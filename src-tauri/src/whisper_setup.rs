use crate::hardware::{
    detect_installed_models, find_python_executable, find_system_python_executable, inspect_hardware,
    meetbrief_whisper_dir, meetbrief_whisper_models_dir, meetbrief_whisper_venv_dir,
    meetbrief_whisper_venv_python,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs::OpenOptions;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

pub const WHISPER_PORT: u16 = 8000;
pub const WHISPER_BASE_URL: &str = "http://127.0.0.1:8000/v1";
pub const ALLOWED_WHISPER_MODELS: &[&str] = &[
    "tiny",
    "base",
    "small",
    "medium",
    "distil-large-v3",
    "large-v3-turbo",
    "large-v3",
];

pub const EMBEDDED_WHISPER_SERVER_PY: &str = r#"import asyncio
import os
import site
import socket
import sys
import tempfile
import threading
from pathlib import Path
from typing import Optional

def _register_windows_cuda_dlls() -> None:
    if sys.platform != "win32":
        return
    candidates = []
    for sp in list(site.getsitepackages()) + [os.path.join(sys.prefix, "Lib", "site-packages")]:
        nvidia_dir = Path(sp) / "nvidia"
        if not nvidia_dir.is_dir():
            continue
        for pkg in ("cublas", "cudnn", "cuda_runtime"):
            bin_dir = nvidia_dir / pkg / "bin"
            if bin_dir.is_dir():
                candidates.append(str(bin_dir))
    for bin_path in candidates:
        try:
            os.add_dll_directory(bin_path)
        except Exception:
            pass
        os.environ["PATH"] = bin_path + os.pathsep + os.environ.get("PATH", "")

_register_windows_cuda_dlls()

import ctranslate2
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from faster_whisper import WhisperModel

MODEL_ID = os.environ.get("MEETBRIEF_WHISPER_MODEL", "small").strip() or "small"
CACHE_DIR = os.environ.get(
    "MEETBRIEF_WHISPER_CACHE",
    str(Path.home() / ".meetbrief" / "whisper" / "models"),
)
PORT = int(os.environ.get("MEETBRIEF_WHISPER_PORT", "8000"))

_model_lock = threading.Lock()
_model = None
_active_device = "cpu"
_active_compute_type = "int8"

def _load_model() -> None:
    global _model, _active_device, _active_compute_type
    Path(CACHE_DIR).mkdir(parents=True, exist_ok=True)
    forced_device = os.environ.get("MEETBRIEF_WHISPER_DEVICE", "").strip().lower()
    use_cuda = False
    if forced_device != "cpu":
        try:
            use_cuda = ctranslate2.get_cuda_device_count() > 0
        except Exception:
            use_cuda = False

    if use_cuda:
        try:
            _model = WhisperModel(
                MODEL_ID,
                device="cuda",
                compute_type="float16",
                download_root=CACHE_DIR,
            )
            _active_device = "cuda"
            _active_compute_type = "float16"
            return
        except Exception as exc:
            print(f"[MeetBrief Whisper] CUDA init failed, falling back to CPU int8: {exc}", flush=True)

    _model = WhisperModel(
        MODEL_ID,
        device="cpu",
        compute_type="int8",
        download_root=CACHE_DIR,
    )
    _active_device = "cpu"
    _active_compute_type = "int8"

def _reload_cpu_fallback() -> None:
    global _model, _active_device, _active_compute_type
    _model = WhisperModel(
        MODEL_ID,
        device="cpu",
        compute_type="int8",
        download_root=CACHE_DIR,
    )
    _active_device = "cpu"
    _active_compute_type = "int8"

_load_model()

app = FastAPI(title="MeetBrief Local Whisper Server")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

_server_ref: Optional[uvicorn.Server] = None

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model": MODEL_ID,
        "device": _active_device,
        "compute_type": _active_compute_type,
        "managed_by": "meetbrief",
    }

@app.get("/v1/models")
async def list_models():
    return {
        "object": "list",
        "data": [
            {
                "id": MODEL_ID,
                "object": "model",
                "owned_by": "meetbrief",
            }
        ],
    }

def _run_transcription(tmp_path: str, language: Optional[str], prompt: Optional[str]) -> str:
    with _model_lock:
        lang = language.strip() if language else None
        if lang and lang.lower() == "auto":
            lang = None
        initial_prompt = prompt.strip() if prompt and prompt.strip() else None
        try:
            segments, _ = _model.transcribe(
                tmp_path,
                language=lang,
                initial_prompt=initial_prompt,
                vad_filter=True,
            )
            return " ".join(seg.text.strip() for seg in segments if seg.text.strip()).strip()
        except Exception as exc:
            if _active_device == "cuda":
                print(f"[MeetBrief Whisper] CUDA transcribe failed, retrying on CPU int8: {exc}", flush=True)
                _reload_cpu_fallback()
                segments, _ = _model.transcribe(
                    tmp_path,
                    language=lang,
                    initial_prompt=initial_prompt,
                    vad_filter=True,
                )
                return " ".join(seg.text.strip() for seg in segments if seg.text.strip()).strip()
            raise

@app.post("/v1/audio/transcriptions")
async def transcribe_audio(
    file: UploadFile = File(...),
    model: Optional[str] = Form(None),
    language: Optional[str] = Form(None),
    prompt: Optional[str] = Form(None),
    response_format: Optional[str] = Form("json"),
):
    suffix = Path(file.filename or "audio.wav").suffix or ".wav"
    fd, tmp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(fd, "wb") as out:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                out.write(chunk)
        text = await asyncio.to_thread(_run_transcription, tmp_path, language, prompt)
        fmt = (response_format or "json").strip().lower()
        if fmt == "text":
            return PlainTextResponse(content=text)
        return JSONResponse(content={"text": text})
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass

@app.post("/shutdown")
async def shutdown(request: Request):
    client_host = request.client.host if request.client else ""
    if client_host not in ("127.0.0.1", "::1", "localhost"):
        raise HTTPException(status_code=403, detail="Loopback only")
    if _server_ref is not None:
        _server_ref.should_exit = True
    threading.Timer(0.35, lambda: os._exit(0)).start()
    return {"status": "shutting_down"}

async def _serve_dual_stack() -> None:
    global _server_ref
    sockets = []
    for family, addr in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        sock = None
        try:
            sock = socket.socket(family, socket.SOCK_STREAM)
            if sys.platform != "win32":
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            if family == socket.AF_INET6:
                sock.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
            sock.bind((addr, PORT))
            sock.listen(128)
            sock.setblocking(False)
            sockets.append(sock)
        except OSError:
            if sock is not None:
                try:
                    sock.close()
                except OSError:
                    pass
    if not sockets:
        raise RuntimeError(f"Could not bind port {PORT} on 127.0.0.1 or ::1")

    config = uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning")
    server = uvicorn.Server(config)
    _server_ref = server
    try:
        await server.serve(sockets=sockets)
    finally:
        for sock in sockets:
            try:
                sock.close()
            except OSError:
                pass

if __name__ == "__main__":
    asyncio.run(_serve_dual_stack())
"#;

pub struct ManagedWhisperChild {
    pub child: Child,
    pub model_id: String,
}

#[derive(Default)]
pub struct WhisperServerState {
    pub process: Arc<Mutex<Option<ManagedWhisperChild>>>,
}

impl Drop for WhisperServerState {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.process.lock() {
            if let Some(mut managed) = guard.take() {
                let _ = managed.child.kill();
                let _ = managed.child.wait();
            }
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalWhisperStatus {
    pub venv_ready: bool,
    pub running: bool,
    pub managed_by_app: bool,
    pub active_model: Option<String>,
    pub base_url: String,
    pub device: Option<String>,
    pub compute_type: Option<String>,
    pub installed_models: Vec<String>,
    pub python_available: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalWhisperProgress {
    pub model_id: String,
    pub stage: String,
    pub percent: u8,
    pub detail: Option<String>,
}

#[derive(Debug, Clone, Default)]
struct HealthProbe {
    running: bool,
    active_model: Option<String>,
    device: Option<String>,
    compute_type: Option<String>,
    managed_by_meetbrief: bool,
}

pub fn validate_model_id(id: &str) -> Result<&'static str, String> {
    let trimmed = id.trim();
    if trimmed != id {
        return Err(format!("Gecersiz model kimligi: {}", id));
    }
    ALLOWED_WHISPER_MODELS
        .iter()
        .copied()
        .find(|&allowed| allowed == id)
        .ok_or_else(|| format!("Desteklenmeyen Whisper modeli: {}", id))
}

fn configure_hidden_command(cmd: &mut Command) {
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

fn emit_progress(app: &AppHandle, model_id: &str, stage: &str, percent: u8, detail: Option<String>) {
    let payload = LocalWhisperProgress {
        model_id: model_id.to_string(),
        stage: stage.to_string(),
        percent,
        detail,
    };
    let _ = app.emit("local-whisper-progress", payload);
}

fn build_local_client(timeout_ms: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .connect_timeout(Duration::from_millis(timeout_ms))
        .timeout(Duration::from_millis(timeout_ms))
        .build()
        .map_err(|e| format!("HTTP istemcisi olusturulamadi: {}", e))
}

async fn probe_whisper_health(timeout_ms: u64) -> HealthProbe {
    let Ok(client) = build_local_client(timeout_ms) else {
        return HealthProbe::default();
    };

    for root in ["http://127.0.0.1:8000", "http://[::1]:8000"] {
        let health_url = format!("{}/health", root);
        if let Ok(resp) = client.get(&health_url).send().await {
            if resp.status().is_success() {
                let text = resp.text().await.unwrap_or_default();
                if let Ok(json) = serde_json::from_str::<Value>(&text) {
                    let active_model = json
                        .get("model")
                        .and_then(Value::as_str)
                        .map(|s| s.to_string());
                    let device = json
                        .get("device")
                        .and_then(Value::as_str)
                        .map(|s| s.to_string());
                    let compute_type = json
                        .get("compute_type")
                        .and_then(Value::as_str)
                        .map(|s| s.to_string());
                    let managed_by_meetbrief = json
                        .get("managed_by")
                        .and_then(Value::as_str)
                        .map(|s| s == "meetbrief")
                        .unwrap_or(false);
                    return HealthProbe {
                        running: true,
                        active_model,
                        device,
                        compute_type,
                        managed_by_meetbrief,
                    };
                }

                // Server responded 200 on /health without JSON payload; probe /v1/models for active model.
                let mut probe = HealthProbe {
                    running: true,
                    ..Default::default()
                };
                if let Ok(mresp) = client.get(&format!("{}/v1/models", root)).send().await {
                    if mresp.status().is_success() {
                        if let Ok(mjson) = mresp.json::<Value>().await {
                            probe.active_model = mjson
                                .get("data")
                                .and_then(Value::as_array)
                                .and_then(|arr| arr.first())
                                .and_then(|item| item.get("id"))
                                .and_then(Value::as_str)
                                .map(|s| s.to_string());
                        }
                    }
                }
                return probe;
            }
        }

        // Also check /v1/models in case an external OpenAI-compatible STT server has no /health route.
        let models_url = format!("{}/v1/models", root);
        if let Ok(resp) = client.get(&models_url).send().await {
            if resp.status().is_success() {
                let active_model = resp
                    .json::<Value>()
                    .await
                    .ok()
                    .and_then(|v| {
                        v.get("data")
                            .and_then(Value::as_array)
                            .and_then(|arr| arr.first())
                            .and_then(|item| item.get("id"))
                            .and_then(Value::as_str)
                            .map(|s| s.to_string())
                    });
                return HealthProbe {
                    running: true,
                    active_model,
                    device: None,
                    compute_type: None,
                    managed_by_meetbrief: false,
                };
            }
        }
    }

    HealthProbe::default()
}

fn check_venv_runtime_ready(venv_python: &Path) -> bool {
    if !venv_python.is_file() {
        return false;
    }
    let mut cmd = Command::new(venv_python);
    cmd.args(["-c", "import faster_whisper, fastapi, uvicorn, multipart"]);
    configure_hidden_command(&mut cmd);
    cmd.output().map(|o| o.status.success()).unwrap_or(false)
}

fn check_venv_cuda_libs_ready(venv_python: &Path) -> bool {
    if !venv_python.is_file() {
        return false;
    }
    let mut cmd = Command::new(venv_python);
    cmd.args(["-c", "import nvidia.cublas, nvidia.cudnn"]);
    configure_hidden_command(&mut cmd);
    cmd.output().map(|o| o.status.success()).unwrap_or(false)
}

fn is_managed_child_alive(process_arc: &Arc<Mutex<Option<ManagedWhisperChild>>>) -> Option<String> {
    let mut guard = process_arc.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(managed) = guard.as_mut() {
        match managed.child.try_wait() {
            Ok(None) => return Some(managed.model_id.clone()),
            _ => {
                *guard = None;
            }
        }
    }
    None
}

async fn collect_status(
    process_arc: &Arc<Mutex<Option<ManagedWhisperChild>>>,
    error: Option<String>,
) -> LocalWhisperStatus {
    let venv_python = meetbrief_whisper_venv_python();
    let venv_ready = check_venv_runtime_ready(&venv_python);
    let health = probe_whisper_health(1200).await;
    let managed_model = is_managed_child_alive(process_arc);
    let managed_by_app = managed_model.is_some() || (health.running && health.managed_by_meetbrief);

    let mut installed_models: Vec<String> = detect_installed_models().into_iter().collect();
    installed_models.sort();

    let python_available = find_python_executable().is_some();

    LocalWhisperStatus {
        venv_ready,
        running: health.running,
        managed_by_app,
        active_model: health.active_model.or(managed_model),
        base_url: WHISPER_BASE_URL.to_string(),
        device: health.device,
        compute_type: health.compute_type,
        installed_models,
        python_available,
        error,
    }
}

fn kill_managed_child(process_arc: &Arc<Mutex<Option<ManagedWhisperChild>>>) {
    let mut guard = process_arc.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(mut managed) = guard.take() {
        let _ = managed.child.kill();
        let _ = managed.child.wait();
    }
}

async fn stop_existing_server_on_port(process_arc: &Arc<Mutex<Option<ManagedWhisperChild>>>) {
    kill_managed_child(process_arc);

    if probe_whisper_health(500).await.running {
        if let Ok(client) = build_local_client(1000) {
            let _ = client.post("http://127.0.0.1:8000/shutdown").send().await;
            let _ = client.post("http://[::1]:8000/shutdown").send().await;
        }
        let deadline = Instant::now() + Duration::from_secs(4);
        while Instant::now() < deadline {
            if !probe_whisper_health(300).await.running {
                break;
            }
            tokio::time::sleep(Duration::from_millis(150)).await;
        }
    }
}

fn write_whisper_server_script() -> Result<PathBuf, String> {
    let whisper_dir = meetbrief_whisper_dir();
    std::fs::create_dir_all(&whisper_dir)
        .map_err(|e| format!("Whisper dizini olusturulamadi: {}", e))?;
    let script_path = whisper_dir.join("server.py");
    std::fs::write(&script_path, EMBEDDED_WHISPER_SERVER_PY)
        .map_err(|e| format!("server.py yazilamadi: {}", e))?;
    Ok(script_path)
}

fn run_command_checked(cmd: &mut Command, context: &str) -> Result<(), String> {
    configure_hidden_command(cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("{} baslatilamadi: {}", context, e))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        let tail: String = if !stderr.trim().is_empty() {
            stderr.lines().rev().take(6).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join("\n")
        } else {
            stdout.lines().rev().take(6).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join("\n")
        };
        return Err(format!("{}: {}", context, tail.trim()));
    }
    Ok(())
}

fn read_server_log_tail() -> String {
    let log_path = meetbrief_whisper_dir().join("server.log");
    let Ok(content) = std::fs::read_to_string(log_path) else {
        return String::new();
    };
    content
        .lines()
        .rev()
        .take(8)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect::<Vec<_>>()
        .join("\n")
}

async fn spawn_and_wait_for_server(
    app: &AppHandle,
    process_arc: &Arc<Mutex<Option<ManagedWhisperChild>>>,
    venv_python: &Path,
    server_script: &Path,
    model_id: &str,
) -> Result<LocalWhisperStatus, String> {
    stop_existing_server_on_port(process_arc).await;

    emit_progress(app, model_id, "starting_server", 88, None);

    let cache_dir = meetbrief_whisper_models_dir();
    std::fs::create_dir_all(&cache_dir)
        .map_err(|e| format!("Model onbellek dizini olusturulamadi: {}", e))?;

    let log_path = meetbrief_whisper_dir().join("server.log");
    let stdout_file = OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .open(&log_path)
        .ok();
    let stderr_file = stdout_file.as_ref().and_then(|f| f.try_clone().ok());

    let mut cmd = Command::new(venv_python);
    cmd.arg(server_script)
        .env("MEETBRIEF_WHISPER_MODEL", model_id)
        .env("MEETBRIEF_WHISPER_CACHE", &cache_dir)
        .env("MEETBRIEF_WHISPER_PORT", WHISPER_PORT.to_string())
        .env("PYTHONUNBUFFERED", "1");

    if let Some(out) = stdout_file {
        cmd.stdout(Stdio::from(out));
    } else {
        cmd.stdout(Stdio::null());
    }
    if let Some(err) = stderr_file {
        cmd.stderr(Stdio::from(err));
    } else {
        cmd.stderr(Stdio::null());
    }
    configure_hidden_command(&mut cmd);

    let child = cmd
        .spawn()
        .map_err(|e| format!("Whisper sunucusu baslatilamadi: {}", e))?;

    {
        let mut guard = process_arc.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(ManagedWhisperChild {
            child,
            model_id: model_id.to_string(),
        });
    }

    let deadline = Instant::now() + Duration::from_secs(45);
    while Instant::now() < deadline {
        // Fail fast if child process exited prematurely.
        let exited = {
            let mut guard = process_arc.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(managed) = guard.as_mut() {
                match managed.child.try_wait() {
                    Ok(Some(status)) => {
                        *guard = None;
                        Some(format!("cikis kodu: {}", status))
                    }
                    Ok(None) => None,
                    Err(e) => {
                        *guard = None;
                        Some(e.to_string())
                    }
                }
            } else {
                Some("process missing".to_string())
            }
        };

        if let Some(reason) = exited {
            let tail = read_server_log_tail();
            let detail = if tail.is_empty() {
                reason
            } else {
                format!("{} — {}", reason, tail)
            };
            emit_progress(app, model_id, "error", 0, Some(detail.clone()));
            return Err(format!("Yerel Whisper sunucusu baslatilamadi ({})", detail));
        }

        let probe = probe_whisper_health(800).await;
        if probe.running {
            emit_progress(app, model_id, "ready", 100, None);
            return Ok(collect_status(process_arc, None).await);
        }

        tokio::time::sleep(Duration::from_millis(300)).await;
    }

    kill_managed_child(process_arc);
    let tail = read_server_log_tail();
    let msg = if tail.is_empty() {
        "Yerel Whisper sunucusu 45 saniye icinde hazir olmadi.".to_string()
    } else {
        format!("Yerel Whisper sunucusu zaman asimina ugradi: {}", tail)
    };
    emit_progress(app, model_id, "error", 0, Some(msg.clone()));
    Err(msg)
}

pub async fn inspect_local_hardware() -> Result<crate::hardware::HardwareProfile, String> {
    tauri::async_runtime::spawn_blocking(inspect_hardware)
        .await
        .map_err(|e| format!("Donanim taramasi basarisiz: {}", e))
}

pub async fn get_local_whisper_status(
    state: &WhisperServerState,
) -> Result<LocalWhisperStatus, String> {
    let process_arc = Arc::clone(&state.process);
    Ok(collect_status(&process_arc, None).await)
}

pub async fn install_local_whisper_model(
    app: AppHandle,
    state: &WhisperServerState,
    model_id: String,
) -> Result<LocalWhisperStatus, String> {
    let valid_model = match validate_model_id(&model_id) {
        Ok(m) => m,
        Err(e) => {
            emit_progress(&app, &model_id, "error", 0, Some(e.clone()));
            return Err(e);
        }
    };

    emit_progress(&app, valid_model, "checking", 5, None);

    let process_arc = Arc::clone(&state.process);
    let app_for_blocking = app.clone();
    let model_owned = valid_model.to_string();

    let (venv_python, server_script) = tauri::async_runtime::spawn_blocking(move || {
        let hw = inspect_hardware();
        let venv_dir = meetbrief_whisper_venv_dir();
        let venv_python = meetbrief_whisper_venv_python();

        // Find Python (prefer existing venv python if valid, else system Python >= 3.9).
        if !venv_python.is_file() {
            let Some((sys_python, _)) = find_system_python_executable() else {
                emit_progress(
                    &app_for_blocking,
                    &model_owned,
                    "error",
                    0,
                    Some("PYTHON_NOT_FOUND".to_string()),
                );
                return Err("PYTHON_NOT_FOUND".to_string());
            };

            emit_progress(&app_for_blocking, &model_owned, "creating_venv", 15, None);
            if let Some(parent) = venv_dir.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| format!("Whisper dizini olusturulamadi: {}", e))?;
            }
            let mut venv_cmd = Command::new(&sys_python);
            venv_cmd.arg("-m").arg("venv").arg(&venv_dir);
            run_command_checked(&mut venv_cmd, "Python venv olusturma")?;
        } else if !check_venv_runtime_ready(&venv_python) {
            emit_progress(&app_for_blocking, &model_owned, "creating_venv", 15, None);
        }

        // Ensure pip exists inside venv.
        let mut pip_check = Command::new(&venv_python);
        pip_check.args(["-m", "pip", "--version"]);
        configure_hidden_command(&mut pip_check);
        if !pip_check.output().map(|o| o.status.success()).unwrap_or(false) {
            let mut ensurepip = Command::new(&venv_python);
            ensurepip.args(["-m", "ensurepip", "--upgrade"]);
            run_command_checked(&mut ensurepip, "pip kurulumu")?;
        }

        let need_runtime = !check_venv_runtime_ready(&venv_python);
        let need_cuda_libs = hw.has_cuda && !check_venv_cuda_libs_ready(&venv_python);

        if need_runtime || need_cuda_libs {
            emit_progress(
                &app_for_blocking,
                &model_owned,
                "installing_runtime",
                35,
                None,
            );
            let mut pip_cmd = Command::new(&venv_python);
            pip_cmd.args([
                "-m",
                "pip",
                "install",
                "--disable-pip-version-check",
                "faster-whisper",
                "fastapi",
                "uvicorn",
                "python-multipart",
            ]);
            if hw.has_cuda {
                pip_cmd.args(["nvidia-cublas-cu12", "nvidia-cudnn-cu12"]);
            }
            run_command_checked(&mut pip_cmd, "Whisper Python paket kurulumu")?;
        }

        let server_script = write_whisper_server_script()?;

        emit_progress(
            &app_for_blocking,
            &model_owned,
            "downloading_model",
            65,
            None,
        );
        let cache_dir = meetbrief_whisper_models_dir();
        std::fs::create_dir_all(&cache_dir)
            .map_err(|e| format!("Model dizini olusturulamadi: {}", e))?;

        let mut dl_cmd = Command::new(&venv_python);
        dl_cmd.args([
            "-c",
            "import sys; from faster_whisper import WhisperModel; WhisperModel(sys.argv[1], device='cpu', compute_type='int8', download_root=sys.argv[2])",
            &model_owned,
            &cache_dir.to_string_lossy(),
        ]);
        run_command_checked(&mut dl_cmd, "Whisper model indirme")?;

        Ok((venv_python, server_script))
    })
    .await
    .map_err(|e| format!("Kurulum gorevi basarisiz: {}", e))??;

    spawn_and_wait_for_server(&app, &process_arc, &venv_python, &server_script, valid_model).await
}

pub async fn start_local_whisper(
    app: AppHandle,
    state: &WhisperServerState,
    model_id: String,
) -> Result<LocalWhisperStatus, String> {
    let valid_model = match validate_model_id(&model_id) {
        Ok(m) => m,
        Err(e) => {
            emit_progress(&app, &model_id, "error", 0, Some(e.clone()));
            return Err(e);
        }
    };

    emit_progress(&app, valid_model, "checking", 10, None);

    let process_arc = Arc::clone(&state.process);
    let (venv_python, server_script) = tauri::async_runtime::spawn_blocking(move || {
        let venv_python = meetbrief_whisper_venv_python();
        if !check_venv_runtime_ready(&venv_python) {
            return Err("VENV_NOT_READY".to_string());
        }
        let server_script = write_whisper_server_script()?;
        Ok((venv_python, server_script))
    })
    .await
    .map_err(|e| format!("Baslatma hazirligi basarisiz: {}", e))??;

    spawn_and_wait_for_server(&app, &process_arc, &venv_python, &server_script, valid_model).await
}

pub async fn stop_local_whisper(
    state: &WhisperServerState,
) -> Result<LocalWhisperStatus, String> {
    let process_arc = Arc::clone(&state.process);
    stop_existing_server_on_port(&process_arc).await;
    Ok(collect_status(&process_arc, None).await)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_model_id_accepts_only_strict_allowlist() {
        for allowed in ALLOWED_WHISPER_MODELS {
            assert_eq!(validate_model_id(allowed), Ok(*allowed));
        }

        let rejected = [
            "",
            "tiny ",
            " large-v3",
            "tiny; rm -rf /",
            "small && calc.exe",
            "../small",
            "Systran/faster-whisper-small",
            "LARGE-V3",
            "unknown-model",
        ];
        for bad in rejected {
            assert!(
                validate_model_id(bad).is_err(),
                "expected '{}' to be rejected",
                bad
            );
        }
    }

    #[test]
    fn embedded_server_py_contains_required_endpoints_and_features() {
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("MEETBRIEF_WHISPER_MODEL"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("MEETBRIEF_WHISPER_CACHE"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("os.add_dll_directory"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("nvidia"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("cublas"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("cudnn"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("CORSMiddleware"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("\"/health\""));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("\"/v1/models\""));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("\"/v1/audio/transcriptions\""));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("\"/shutdown\""));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("127.0.0.1"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("::1"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("response_format"));
        assert!(EMBEDDED_WHISPER_SERVER_PY.contains("PlainTextResponse"));
    }

    #[test]
    fn local_whisper_status_serializes_with_camel_case_keys() {
        let status = LocalWhisperStatus {
            venv_ready: true,
            running: true,
            managed_by_app: true,
            active_model: Some("large-v3-turbo".into()),
            base_url: WHISPER_BASE_URL.into(),
            device: Some("cuda".into()),
            compute_type: Some("float16".into()),
            installed_models: vec!["large-v3-turbo".into()],
            python_available: true,
            error: None,
        };
        let json = serde_json::to_value(&status).unwrap();
        assert!(json.get("venvReady").is_some());
        assert!(json.get("managedByApp").is_some());
        assert!(json.get("activeModel").is_some());
        assert!(json.get("baseUrl").is_some());
        assert!(json.get("computeType").is_some());
        assert!(json.get("installedModels").is_some());
        assert!(json.get("pythonAvailable").is_some());
    }
}
