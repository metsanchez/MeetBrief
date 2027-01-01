use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::process::Command;
use sysinfo::{Disks, System};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelRecommendation {
    pub id: String,
    pub name: String,
    pub download_size_mb: u32,
    pub min_ram_gb: f64,
    pub min_vram_gb: f64,
    pub speed_tier: String,
    pub turkish_quality: String,
    pub tier: String,
    pub estimated_device: String,
    pub installed: bool,
    pub reason_code: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HardwareProfile {
    pub os: String,
    pub arch: String,
    pub cpu_name: String,
    pub cpu_cores: u32,
    pub total_ram_gb: f64,
    pub available_ram_gb: f64,
    pub gpu_name: Option<String>,
    pub gpu_vendor: String,
    pub gpu_vram_gb: Option<f64>,
    pub has_cuda: bool,
    pub has_metal: bool,
    pub free_disk_gb: f64,
    pub python_available: bool,
    pub python_version: Option<String>,
    pub recommended_device: String,
    pub recommended_compute_type: String,
    pub recommendations: Vec<LocalModelRecommendation>,
}

struct ModelCatalogEntry {
    id: &'static str,
    name: &'static str,
    download_size_mb: u32,
    min_ram_gb: f64,
    min_vram_gb: f64,
    speed_tier: &'static str,
    turkish_quality: &'static str,
}

const MODEL_CATALOG: &[ModelCatalogEntry] = &[
    ModelCatalogEntry {
        id: "tiny",
        name: "Whisper Tiny",
        download_size_mb: 75,
        min_ram_gb: 2.0,
        min_vram_gb: 1.0,
        speed_tier: "ultra-fast",
        turkish_quality: "basic",
    },
    ModelCatalogEntry {
        id: "base",
        name: "Whisper Base",
        download_size_mb: 145,
        min_ram_gb: 3.0,
        min_vram_gb: 1.0,
        speed_tier: "ultra-fast",
        turkish_quality: "basic",
    },
    ModelCatalogEntry {
        id: "small",
        name: "Whisper Small",
        download_size_mb: 480,
        min_ram_gb: 4.0,
        min_vram_gb: 2.0,
        speed_tier: "fast",
        turkish_quality: "good",
    },
    ModelCatalogEntry {
        id: "medium",
        name: "Whisper Medium",
        download_size_mb: 1500,
        min_ram_gb: 8.0,
        min_vram_gb: 4.5,
        speed_tier: "balanced",
        turkish_quality: "great",
    },
    ModelCatalogEntry {
        id: "distil-large-v3",
        name: "Distil Whisper Large v3",
        download_size_mb: 1500,
        min_ram_gb: 8.0,
        min_vram_gb: 4.5,
        speed_tier: "fast",
        turkish_quality: "great",
    },
    ModelCatalogEntry {
        id: "large-v3-turbo",
        name: "Whisper Large v3 Turbo",
        download_size_mb: 1620,
        min_ram_gb: 10.0,
        min_vram_gb: 5.5,
        speed_tier: "fast",
        turkish_quality: "best",
    },
    ModelCatalogEntry {
        id: "large-v3",
        name: "Whisper Large v3",
        download_size_mb: 3050,
        min_ram_gb: 16.0,
        min_vram_gb: 8.0,
        speed_tier: "accurate",
        turkish_quality: "best",
    },
];

pub fn user_home_dir() -> PathBuf {
    #[cfg(windows)]
    {
        if let Ok(profile) = std::env::var("USERPROFILE") {
            if !profile.trim().is_empty() {
                return PathBuf::from(profile);
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            if !home.trim().is_empty() {
                return PathBuf::from(home);
            }
        }
    }
    #[cfg(not(windows))]
    {
        if let Ok(home) = std::env::var("HOME") {
            if !home.trim().is_empty() {
                return PathBuf::from(home);
            }
        }
        if let Ok(profile) = std::env::var("USERPROFILE") {
            if !profile.trim().is_empty() {
                return PathBuf::from(profile);
            }
        }
    }
    std::env::temp_dir()
}

pub fn meetbrief_whisper_dir() -> PathBuf {
    user_home_dir().join(".meetbrief").join("whisper")
}

pub fn meetbrief_whisper_models_dir() -> PathBuf {
    meetbrief_whisper_dir().join("models")
}

pub fn meetbrief_whisper_venv_dir() -> PathBuf {
    meetbrief_whisper_dir().join(".venv")
}

pub fn meetbrief_whisper_venv_python() -> PathBuf {
    #[cfg(windows)]
    {
        meetbrief_whisper_venv_dir().join("Scripts").join("python.exe")
    }
    #[cfg(not(windows))]
    {
        meetbrief_whisper_venv_dir().join("bin").join("python")
    }
}

fn round_one_decimal(value: f64) -> f64 {
    (value * 10.0).round() / 10.0
}

fn bytes_to_gb(bytes: u64) -> f64 {
    round_one_decimal(bytes as f64 / (1024.0 * 1024.0 * 1024.0))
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

/// Parses `nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits` output.
/// Picks the GPU with the largest VRAM if multiple GPUs are present.
pub fn parse_nvidia_smi_output(output: &str) -> Option<(String, f64)> {
    let mut best: Option<(String, f64)> = None;
    for line in output.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Some((name_part, mem_part)) = trimmed.rsplit_once(',') else {
            continue;
        };
        let name = name_part.trim();
        if name.is_empty() {
            continue;
        }
        let Ok(mib) = mem_part.trim().parse::<f64>() else {
            continue;
        };
        if !mib.is_finite() || mib <= 0.0 {
            continue;
        }
        let vram_gb = round_one_decimal(mib / 1024.0);
        match &best {
            Some((_, current_vram)) if *current_vram >= vram_gb => {}
            _ => best = Some((name.to_string(), vram_gb)),
        }
    }
    best
}

fn probe_nvidia_gpu() -> Option<(String, f64)> {
    let mut candidates = vec!["nvidia-smi".to_string()];
    #[cfg(windows)]
    {
        candidates.push(r"C:\Windows\System32\nvidia-smi.exe".to_string());
        candidates.push(r"C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe".to_string());
    }

    for bin in candidates {
        let mut cmd = Command::new(&bin);
        cmd.args([
            "--query-gpu=name,memory.total",
            "--format=csv,noheader,nounits",
        ]);
        configure_hidden_command(&mut cmd);
        if let Ok(output) = cmd.output() {
            if output.status.success() {
                let stdout = String::from_utf8_lossy(&output.stdout);
                if let Some(parsed) = parse_nvidia_smi_output(&stdout) {
                    return Some(parsed);
                }
            }
        }
    }
    None
}

fn parse_python_version_output(output: &str) -> Option<(u32, u32, String)> {
    let trimmed = output.trim();
    let version_str = trimmed
        .strip_prefix("Python ")
        .or_else(|| trimmed.strip_prefix("python "))?
        .trim();
    let mut parts = version_str.split('.');
    let major = parts.next()?.parse::<u32>().ok()?;
    let minor_raw = parts.next()?;
    let minor_digits: String = minor_raw
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    let minor = minor_digits.parse::<u32>().ok()?;
    Some((major, minor, version_str.to_string()))
}

fn probe_python_candidate(program: &str, pre_args: &[&str]) -> Option<(PathBuf, String)> {
    let mut cmd = Command::new(program);
    for arg in pre_args {
        cmd.arg(arg);
    }
    cmd.arg("--version");
    configure_hidden_command(&mut cmd);

    let output = cmd.output().ok()?;
    if !output.status.success() {
        return None;
    }

    let combined = if output.stdout.is_empty() {
        String::from_utf8_lossy(&output.stderr).to_string()
    } else {
        String::from_utf8_lossy(&output.stdout).to_string()
    };

    let (major, minor, version_str) = parse_python_version_output(&combined)?;
    if (major, minor) < (3, 9) {
        return None;
    }

    // Resolve the actual executable path when `py -3` is used so venv creation uses a real binary.
    if !pre_args.is_empty() {
        let mut exe_cmd = Command::new(program);
        for arg in pre_args {
            exe_cmd.arg(arg);
        }
        exe_cmd.args(["-c", "import sys; print(sys.executable)"]);
        configure_hidden_command(&mut exe_cmd);
        if let Ok(exe_out) = exe_cmd.output() {
            if exe_out.status.success() {
                let exe_path = String::from_utf8_lossy(&exe_out.stdout).trim().to_string();
                if !exe_path.is_empty() {
                    return Some((PathBuf::from(exe_path), version_str));
                }
            }
        }
    }

    Some((PathBuf::from(program), version_str))
}

/// Finds a usable Python >= 3.9 interpreter, preferring MeetBrief's managed `.venv` first.
pub fn find_python_executable() -> Option<(PathBuf, String)> {
    let venv_python = meetbrief_whisper_venv_python();
    if venv_python.exists() {
        if let Some(found) = probe_python_candidate(&venv_python.to_string_lossy(), &[]) {
            return Some(found);
        }
    }

    find_system_python_executable()
}

/// Finds a system Python >= 3.9 interpreter (excluding the managed `.venv`).
pub fn find_system_python_executable() -> Option<(PathBuf, String)> {
    #[cfg(windows)]
    let candidates: &[(&str, &[&str])] = &[
        ("py", &["-3"]),
        ("python3", &[]),
        ("python", &[]),
    ];

    #[cfg(target_os = "macos")]
    let candidates: &[(&str, &[&str])] = &[
        ("/opt/homebrew/bin/python3", &[]),
        (
            "/Library/Frameworks/Python.framework/Versions/Current/bin/python3",
            &[],
        ),
        ("/usr/local/bin/python3", &[]),
        ("python3", &[]),
        ("python", &[]),
    ];

    #[cfg(all(not(windows), not(target_os = "macos")))]
    let candidates: &[(&str, &[&str])] = &[
        ("python3", &[]),
        ("/usr/bin/python3", &[]),
        ("/usr/local/bin/python3", &[]),
        ("python", &[]),
    ];

    for (program, args) in candidates {
        if let Some(found) = probe_python_candidate(program, args) {
            return Some(found);
        }
    }
    None
}

fn dir_contains_model_files(dir: &Path) -> bool {
    let snapshots = dir.join("snapshots");
    if snapshots.is_dir() {
        if let Ok(mut entries) = std::fs::read_dir(&snapshots) {
            if entries.any(|e| e.is_ok()) {
                return true;
            }
        }
    }

    if dir.join("model.bin").is_file() || dir.join("config.json").is_file() {
        return true;
    }

    if let Ok(entries) = std::fs::read_dir(dir) {
        let mut has_any = false;
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if name.ends_with(".incomplete") {
                return false;
            }
            if name.ends_with(".bin") || name.ends_with(".safetensors") || name == "blobs" {
                has_any = true;
            }
        }
        if has_any {
            return true;
        }
    }

    false
}

fn folder_matches_model_id(folder_name_lower: &str, model_id: &str) -> bool {
    if !folder_name_lower.starts_with("models--") || !folder_name_lower.contains("whisper") {
        return false;
    }

    if folder_name_lower == format!("models--systran--faster-whisper-{}", model_id)
        || folder_name_lower == format!("models--mobiuslabsgmbh--faster-whisper-{}", model_id)
        || folder_name_lower == format!("models--systran--faster-{}", model_id)
    {
        return true;
    }

    if model_id == "distil-large-v3"
        && folder_name_lower.contains("distil")
        && folder_name_lower.ends_with("large-v3")
    {
        return true;
    }

    // Ensure `large-v3` does NOT falsely match `large-v3-turbo` or `distil-whisper-large-v3`.
    if model_id == "large-v3"
        && (folder_name_lower.contains("turbo") || folder_name_lower.contains("distil"))
    {
        return false;
    }

    folder_name_lower.ends_with(&format!("-{}", model_id))
        || folder_name_lower.ends_with(&format!("--{}", model_id))
}

pub fn scan_installed_models_in_dirs(dirs: &[PathBuf]) -> HashSet<String> {
    let mut installed = HashSet::new();
    for root in dirs {
        if !root.is_dir() {
            continue;
        }
        let Ok(entries) = std::fs::read_dir(root) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let name_lower = entry.file_name().to_string_lossy().to_ascii_lowercase();
            for model in MODEL_CATALOG {
                if folder_matches_model_id(&name_lower, model.id) && dir_contains_model_files(&path) {
                    installed.insert(model.id.to_string());
                }
            }
        }
    }
    installed
}

pub fn detect_installed_models() -> HashSet<String> {
    let home = user_home_dir();
    let mut dirs = vec![
        meetbrief_whisper_models_dir(),
        home.join(".cache").join("huggingface").join("hub"),
    ];
    if let Ok(hf_hub) = std::env::var("HF_HUB_CACHE") {
        if !hf_hub.trim().is_empty() {
            dirs.push(PathBuf::from(hf_hub));
        }
    }
    if let Ok(hf_home) = std::env::var("HF_HOME") {
        if !hf_home.trim().is_empty() {
            dirs.push(PathBuf::from(hf_home).join("hub"));
        }
    }
    scan_installed_models_in_dirs(&dirs)
}

fn free_disk_gb_for_path(target: &Path) -> f64 {
    let disks = Disks::new_with_refreshed_list();
    let target_str = target.to_string_lossy().to_ascii_lowercase();

    let mut best_match: Option<(usize, u64)> = None;
    for disk in disks.list() {
        let mount = disk.mount_point().to_string_lossy().to_ascii_lowercase();
        let matches = if cfg!(windows) {
            target_str.starts_with(&mount)
        } else {
            target.starts_with(disk.mount_point())
        };
        if matches {
            let len = mount.len();
            match best_match {
                Some((best_len, _)) if best_len >= len => {}
                _ => best_match = Some((len, disk.available_space())),
            }
        }
    }

    if let Some((_, bytes)) = best_match {
        return bytes_to_gb(bytes);
    }

    disks
        .list()
        .first()
        .map(|d| bytes_to_gb(d.available_space()))
        .unwrap_or(0.0)
}

fn tier_rank(tier: &str) -> u8 {
    match tier {
        "recommended" => 0,
        "compatible" => 1,
        "heavy" => 2,
        _ => 3,
    }
}

fn model_preference_order(id: &str) -> u8 {
    match id {
        "large-v3-turbo" => 0,
        "large-v3" => 1,
        "distil-large-v3" => 2,
        "medium" => 3,
        "small" => 4,
        "base" => 5,
        "tiny" => 6,
        _ => 7,
    }
}

/// Deterministically scores all 7 local Whisper models for the supplied hardware profile
/// and installed model IDs, marking at most one (and whenever disk permits, exactly one)
/// model as `"recommended"`.
pub fn build_recommendations(
    hw: &HardwareProfile,
    installed_ids: &HashSet<String>,
) -> Vec<LocalModelRecommendation> {
    let estimated_device = if hw.has_cuda {
        "NVIDIA CUDA (float16)".to_string()
    } else {
        "CPU (int8)".to_string()
    };

    let vram = hw.gpu_vram_gb.unwrap_or(0.0);
    let ram = hw.total_ram_gb;
    let disk_mb = hw.free_disk_gb * 1024.0;
    let cores = hw.cpu_cores;

    // Step 1: Determine baseline tier & reason_code for each model based on GPU / RAM / CPU.
    let mut recs: Vec<LocalModelRecommendation> = MODEL_CATALOG
        .iter()
        .map(|entry| {
            let installed = installed_ids.contains(entry.id);
            let (mut tier, mut reason) = if hw.has_cuda && vram >= 3.5 && ram >= 8.0 {
                if vram >= 6.0 && ram >= 12.0 && hw.free_disk_gb >= 3.0 {
                    match entry.id {
                        "large-v3-turbo" => ("recommended", "best_for_gpu"),
                        "large-v3" => {
                            if vram >= 7.8 && ram >= 16.0 {
                                ("compatible", "high_accuracy_gpu")
                            } else {
                                ("heavy", "low_vram")
                            }
                        }
                        "distil-large-v3" | "medium" => ("compatible", "balanced_option"),
                        "small" | "base" | "tiny" => ("compatible", "fast_lightweight"),
                        _ => ("compatible", "balanced_option"),
                    }
                } else if vram >= 5.0 {
                    match entry.id {
                        "medium" => ("recommended", "best_for_gpu"),
                        "distil-large-v3" => ("compatible", "balanced_option"),
                        "small" | "base" | "tiny" => ("compatible", "fast_lightweight"),
                        "large-v3-turbo" => ("heavy", "low_vram"),
                        "large-v3" => ("unsupported", "low_vram"),
                        _ => ("compatible", "balanced_option"),
                    }
                } else {
                    // 3.5 GB <= VRAM < 5.0 GB
                    match entry.id {
                        "small" => ("recommended", "best_for_gpu"),
                        "tiny" | "base" => ("compatible", "fast_lightweight"),
                        "medium" | "distil-large-v3" => ("heavy", "low_vram"),
                        "large-v3-turbo" | "large-v3" => ("unsupported", "low_vram"),
                        _ => ("unsupported", "low_vram"),
                    }
                }
            } else if ram >= 16.0 && cores >= 6 && hw.free_disk_gb >= 2.0 {
                match entry.id {
                    "small" => ("recommended", "best_for_cpu"),
                    "tiny" | "base" => ("compatible", "fast_lightweight"),
                    "medium" => ("compatible", "balanced_option"),
                    "distil-large-v3" | "large-v3-turbo" | "large-v3" => ("heavy", "low_vram"),
                    _ => ("heavy", "low_vram"),
                }
            } else if ram >= 8.0 {
                match entry.id {
                    "base" => ("recommended", "fast_lightweight"),
                    "tiny" => ("compatible", "fast_lightweight"),
                    "small" => ("compatible", "balanced_option"),
                    "medium" => ("heavy", "low_ram"),
                    "distil-large-v3" | "large-v3-turbo" | "large-v3" => ("unsupported", "low_ram"),
                    _ => ("unsupported", "low_ram"),
                }
            } else {
                // Low RAM (< 8 GB)
                match entry.id {
                    "tiny" => ("recommended", "fast_lightweight"),
                    "base" => ("compatible", "fast_lightweight"),
                    _ => ("unsupported", "low_ram"),
                }
            };

            // Step 2: Disk space gate — any non-installed model needing > free disk * 1024 (at 2x download size) is unsupported.
            let required_disk_mb = (entry.download_size_mb as f64) * 2.0;
            if !installed && required_disk_mb > disk_mb {
                tier = "unsupported";
                reason = "low_disk";
            }

            LocalModelRecommendation {
                id: entry.id.to_string(),
                name: entry.name.to_string(),
                download_size_mb: entry.download_size_mb,
                min_ram_gb: entry.min_ram_gb,
                min_vram_gb: entry.min_vram_gb,
                speed_tier: entry.speed_tier.to_string(),
                turkish_quality: entry.turkish_quality.to_string(),
                tier: tier.to_string(),
                estimated_device: estimated_device.clone(),
                installed,
                reason_code: reason.to_string(),
            }
        })
        .collect();

    // Step 3: Ensure EXACTLY ONE best model is marked `"recommended"` (when at least one model is viable).
    let rec_count = recs.iter().filter(|r| r.tier == "recommended").count();
    if rec_count == 0 {
        let best_idx = recs
            .iter()
            .enumerate()
            .filter(|(_, r)| r.tier != "unsupported")
            .min_by_key(|(_, r)| (tier_rank(&r.tier), model_preference_order(&r.id)))
            .map(|(idx, _)| idx);

        if let Some(idx) = best_idx {
            recs[idx].tier = "recommended".to_string();
            if recs[idx].reason_code == "low_vram" || recs[idx].reason_code == "low_ram" {
                recs[idx].reason_code = if hw.has_cuda {
                    "best_for_gpu".to_string()
                } else {
                    "fast_lightweight".to_string()
                };
            }
        }
    } else if rec_count > 1 {
        let mut kept_first = false;
        for rec in &mut recs {
            if rec.tier == "recommended" {
                if !kept_first {
                    kept_first = true;
                } else {
                    rec.tier = "compatible".to_string();
                }
            }
        }
    }

    // Step 4: Sort `"recommended"` first, then `"compatible"`, then `"heavy"`, then `"unsupported"`.
    recs.sort_by_key(|r| (tier_rank(&r.tier), model_preference_order(&r.id)));
    recs
}

pub fn inspect_hardware() -> HardwareProfile {
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_cpu_all();

    let cpu_name = sys
        .cpus()
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Unknown CPU".to_string());

    let cpu_cores = sys
        .physical_core_count()
        .filter(|&n| n > 0)
        .unwrap_or_else(|| {
            let logical = sys.cpus().len();
            if logical > 0 {
                logical
            } else {
                std::thread::available_parallelism()
                    .map(|n| n.get())
                    .unwrap_or(4)
            }
        }) as u32;

    let total_ram_gb = bytes_to_gb(sys.total_memory());
    let available_ram_gb = bytes_to_gb(sys.available_memory());

    let os = match std::env::consts::OS {
        "windows" => "windows",
        "macos" => "macos",
        "linux" => "linux",
        other => other,
    }
    .to_string();
    let arch = std::env::consts::ARCH.to_string();

    let mut gpu_name: Option<String> = None;
    let mut gpu_vendor = "none".to_string();
    let mut gpu_vram_gb: Option<f64> = None;
    let mut has_cuda = false;
    let mut has_metal = false;

    if let Some((name, vram)) = probe_nvidia_gpu() {
        gpu_name = Some(name);
        gpu_vendor = "nvidia".to_string();
        gpu_vram_gb = Some(vram);
        has_cuda = true;
    } else if os == "macos" && arch == "aarch64" {
        gpu_name = Some("Apple Silicon (Unified Memory)".to_string());
        gpu_vendor = "apple".to_string();
        has_metal = true;
    }

    let whisper_dir = meetbrief_whisper_dir();
    let disk_probe_path = if whisper_dir.exists() {
        whisper_dir
    } else {
        user_home_dir()
    };
    let free_disk_gb = free_disk_gb_for_path(&disk_probe_path);

    let (python_available, python_version) = match find_python_executable() {
        Some((_, ver)) => (true, Some(ver)),
        None => (false, None),
    };

    let (recommended_device, recommended_compute_type) = if has_cuda {
        ("cuda".to_string(), "float16".to_string())
    } else {
        ("cpu".to_string(), "int8".to_string())
    };

    let mut profile = HardwareProfile {
        os,
        arch,
        cpu_name,
        cpu_cores,
        total_ram_gb,
        available_ram_gb,
        gpu_name,
        gpu_vendor,
        gpu_vram_gb,
        has_cuda,
        has_metal,
        free_disk_gb,
        python_available,
        python_version,
        recommended_device,
        recommended_compute_type,
        recommendations: Vec::new(),
    };

    let installed_ids = detect_installed_models();
    profile.recommendations = build_recommendations(&profile, &installed_ids);
    profile
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_profile() -> HardwareProfile {
        HardwareProfile {
            os: "windows".into(),
            arch: "x86_64".into(),
            cpu_name: "Test CPU".into(),
            cpu_cores: 8,
            total_ram_gb: 32.0,
            available_ram_gb: 24.0,
            gpu_name: None,
            gpu_vendor: "none".into(),
            gpu_vram_gb: None,
            has_cuda: false,
            has_metal: false,
            free_disk_gb: 100.0,
            python_available: true,
            python_version: Some("3.12.0".into()),
            recommended_device: "cpu".into(),
            recommended_compute_type: "int8".into(),
            recommendations: Vec::new(),
        }
    }

    #[test]
    fn parse_nvidia_smi_output_handles_single_multi_and_invalid_lines() {
        let single = "NVIDIA GeForce RTX 5060, 8151\n";
        assert_eq!(
            parse_nvidia_smi_output(single),
            Some(("NVIDIA GeForce RTX 5060".to_string(), 8.0))
        );

        let multi = "NVIDIA GeForce GTX 1050, 4096\nNVIDIA GeForce RTX 4090, 24564\n";
        assert_eq!(
            parse_nvidia_smi_output(multi),
            Some(("NVIDIA GeForce RTX 4090".to_string(), 24.0))
        );

        assert_eq!(parse_nvidia_smi_output(""), None);
        assert_eq!(parse_nvidia_smi_output("No devices were found"), None);
        assert_eq!(parse_nvidia_smi_output("GPU Name, N/A"), None);
    }

    #[test]
    fn parse_python_version_output_requires_3_9_or_newer() {
        assert_eq!(
            parse_python_version_output("Python 3.12.4\n"),
            Some((3, 12, "3.12.4".into()))
        );
        assert_eq!(
            parse_python_version_output("Python 3.9.0"),
            Some((3, 9, "3.9.0".into()))
        );
        assert_eq!(parse_python_version_output("Python was not found"), None);
    }

    #[test]
    fn build_recommendations_rtx_8gb_recommends_large_v3_turbo() {
        let mut hw = base_profile();
        hw.gpu_name = Some("NVIDIA GeForce RTX 5060".into());
        hw.gpu_vendor = "nvidia".into();
        hw.gpu_vram_gb = Some(8.0);
        hw.has_cuda = true;
        hw.recommended_device = "cuda".into();
        hw.recommended_compute_type = "float16".into();

        let recs = build_recommendations(&hw, &HashSet::new());
        assert_eq!(
            recs.iter().filter(|r| r.tier == "recommended").count(),
            1
        );
        assert_eq!(recs[0].id, "large-v3-turbo");
        assert_eq!(recs[0].tier, "recommended");
        assert_eq!(recs[0].reason_code, "best_for_gpu");
        assert_eq!(recs[0].estimated_device, "NVIDIA CUDA (float16)");

        let large = recs.iter().find(|r| r.id == "large-v3").unwrap();
        assert_eq!(large.tier, "compatible");
        assert_eq!(large.reason_code, "high_accuracy_gpu");
    }

    #[test]
    fn build_recommendations_gpu_4gb_recommends_small() {
        let mut hw = base_profile();
        hw.gpu_name = Some("NVIDIA GeForce GTX 1650".into());
        hw.gpu_vendor = "nvidia".into();
        hw.gpu_vram_gb = Some(4.0);
        hw.has_cuda = true;
        hw.total_ram_gb = 16.0;
        hw.recommended_device = "cuda".into();
        hw.recommended_compute_type = "float16".into();

        let recs = build_recommendations(&hw, &HashSet::new());
        assert_eq!(
            recs.iter().filter(|r| r.tier == "recommended").count(),
            1
        );
        assert_eq!(recs[0].id, "small");
        assert_eq!(recs[0].tier, "recommended");
        assert_eq!(recs[0].reason_code, "best_for_gpu");

        let turbo = recs.iter().find(|r| r.id == "large-v3-turbo").unwrap();
        assert_eq!(turbo.tier, "unsupported");
        assert_eq!(turbo.reason_code, "low_vram");
    }

    #[test]
    fn build_recommendations_cpu_16gb_recommends_small() {
        let mut hw = base_profile();
        hw.total_ram_gb = 16.0;
        hw.cpu_cores = 8;

        let recs = build_recommendations(&hw, &HashSet::new());
        assert_eq!(
            recs.iter().filter(|r| r.tier == "recommended").count(),
            1
        );
        assert_eq!(recs[0].id, "small");
        assert_eq!(recs[0].tier, "recommended");
        assert_eq!(recs[0].reason_code, "best_for_cpu");
        assert_eq!(recs[0].estimated_device, "CPU (int8)");

        let medium = recs.iter().find(|r| r.id == "medium").unwrap();
        assert_eq!(medium.tier, "compatible");
        let turbo = recs.iter().find(|r| r.id == "large-v3-turbo").unwrap();
        assert_eq!(turbo.tier, "heavy");
    }

    #[test]
    fn build_recommendations_cpu_8gb_recommends_base() {
        let mut hw = base_profile();
        hw.total_ram_gb = 8.0;
        hw.cpu_cores = 4;

        let recs = build_recommendations(&hw, &HashSet::new());
        assert_eq!(
            recs.iter().filter(|r| r.tier == "recommended").count(),
            1
        );
        assert_eq!(recs[0].id, "base");
        assert_eq!(recs[0].tier, "recommended");
        assert_eq!(recs[0].reason_code, "fast_lightweight");

        let medium = recs.iter().find(|r| r.id == "medium").unwrap();
        assert_eq!(medium.tier, "heavy");
        let large = recs.iter().find(|r| r.id == "large-v3").unwrap();
        assert_eq!(large.tier, "unsupported");
        assert_eq!(large.reason_code, "low_ram");
    }

    #[test]
    fn build_recommendations_low_disk_blocks_large_models_unless_installed() {
        let mut hw = base_profile();
        hw.gpu_name = Some("NVIDIA GeForce RTX 5060".into());
        hw.gpu_vendor = "nvidia".into();
        hw.gpu_vram_gb = Some(8.0);
        hw.has_cuda = true;
        hw.free_disk_gb = 1.0; // 1024 MB free -> blocks models with download_size_mb * 2 > 1024 (i.e. >= 513 MB)

        let recs = build_recommendations(&hw, &HashSet::new());
        assert_eq!(
            recs.iter().filter(|r| r.tier == "recommended").count(),
            1
        );
        assert_eq!(recs[0].id, "small"); // 480 * 2 = 960 MB <= 1024 MB
        assert_eq!(recs[0].tier, "recommended");

        let turbo = recs.iter().find(|r| r.id == "large-v3-turbo").unwrap();
        assert_eq!(turbo.tier, "unsupported");
        assert_eq!(turbo.reason_code, "low_disk");

        // If large-v3-turbo is already installed, disk gate does NOT block it.
        let mut installed = HashSet::new();
        installed.insert("large-v3-turbo".to_string());
        hw.free_disk_gb = 3.5;
        let recs_installed = build_recommendations(&hw, &installed);
        let turbo_installed = recs_installed
            .iter()
            .find(|r| r.id == "large-v3-turbo")
            .unwrap();
        assert!(turbo_installed.installed);
        assert_eq!(turbo_installed.tier, "recommended");
    }

    #[test]
    fn folder_matching_does_not_confuse_large_v3_with_turbo_or_distil() {
        assert!(folder_matches_model_id(
            "models--systran--faster-whisper-large-v3",
            "large-v3"
        ));
        assert!(!folder_matches_model_id(
            "models--mobiuslabsgmbh--faster-whisper-large-v3-turbo",
            "large-v3"
        ));
        assert!(!folder_matches_model_id(
            "models--systran--faster-distil-whisper-large-v3",
            "large-v3"
        ));
        assert!(folder_matches_model_id(
            "models--mobiuslabsgmbh--faster-whisper-large-v3-turbo",
            "large-v3-turbo"
        ));
        assert!(folder_matches_model_id(
            "models--systran--faster-distil-whisper-large-v3",
            "distil-large-v3"
        ));
    }

    #[test]
    fn recommendations_are_sorted_by_tier_order() {
        let mut hw = base_profile();
        hw.total_ram_gb = 8.0;
        let recs = build_recommendations(&hw, &HashSet::new());
        let ranks: Vec<u8> = recs.iter().map(|r| tier_rank(&r.tier)).collect();
        let mut sorted_ranks = ranks.clone();
        sorted_ranks.sort();
        assert_eq!(ranks, sorted_ranks);
    }
}
