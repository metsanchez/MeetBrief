use base64::Engine as _;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeSet, HashMap, HashSet};
use std::time::Duration;
use url::{Host, Url};

const DEFAULT_DISCOVERY_TIMEOUT_MS: u64 = 2500;
const MIN_DISCOVERY_TIMEOUT_MS: u64 = 200;
const MAX_DISCOVERY_TIMEOUT_MS: u64 = 15_000;
const DEFAULT_HTTP_TIMEOUT_MS: u64 = 30_000;
const MAX_HTTP_TIMEOUT_MS: u64 = 600_000;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredLocalServer {
    pub id: String,
    pub provider_id: String,
    pub name: String,
    pub base_url: String,
    pub kind: String,
    pub models: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub running_models: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalHttpRequest {
    pub url: String,
    pub method: String,
    #[serde(default)]
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
    pub body_base64: Option<String>,
    pub timeout_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalHttpResponse {
    pub status: u16,
    pub headers: HashMap<String, String>,
    pub body: String,
}

fn build_loopback_client(timeout_ms: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .connect_timeout(Duration::from_millis(timeout_ms.min(5_000)))
        .timeout(Duration::from_millis(timeout_ms))
        .build()
        .map_err(|e| format!("HTTP istemcisi olusturulamadi: {}", e))
}

fn is_loopback_host(host: &Host<&str>) -> bool {
    match host {
        Host::Domain(domain) => domain.eq_ignore_ascii_case("localhost"),
        Host::Ipv4(ip) => ip.is_loopback(),
        Host::Ipv6(ip) => ip.is_loopback(),
    }
}

pub fn validate_loopback_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("URL bos olamaz.".into());
    }
    let parsed = Url::parse(trimmed).map_err(|e| format!("Gecersiz URL: {}", e))?;
    if parsed.scheme() != "http" {
        return Err("Yerel HTTP koprusu yalnizca http:// protokolunu destekler.".into());
    }
    let host = parsed
        .host()
        .ok_or_else(|| "URL icinde host bulunamadi.".to_string())?;
    if !is_loopback_host(&host) {
        return Err(
            "Yerel HTTP koprusu yalnizca localhost / 127.0.0.1 / [::1] adreslerine izin verir."
                .into(),
        );
    }
    Ok(parsed)
}

fn rewrite_localhost_to_ipv4(url: &Url) -> Option<Url> {
    if let Some(Host::Domain(domain)) = url.host() {
        if domain.eq_ignore_ascii_case("localhost") {
            let mut cloned = url.clone();
            if cloned.set_host(Some("127.0.0.1")).is_ok() {
                return Some(cloned);
            }
        }
    }
    None
}

fn rewrite_localhost_to_ipv6(url: &Url) -> Option<Url> {
    if let Some(Host::Domain(domain)) = url.host() {
        if domain.eq_ignore_ascii_case("localhost") {
            let mut cloned = url.clone();
            if cloned.set_host(Some("[::1]")).is_ok() {
                return Some(cloned);
            }
        }
    }
    None
}

/// Normalizes an `OLLAMA_HOST` or custom Ollama base URL into a loopback root URL
/// (e.g. `0.0.0.0:11435` -> `http://127.0.0.1:11435`, `http://localhost:11434/v1` -> `http://127.0.0.1:11434`).
pub fn normalize_ollama_host(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    let with_scheme = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else if let Some(port) = trimmed.strip_prefix(':') {
        format!("http://127.0.0.1:{}", port)
    } else {
        format!("http://{}", trimmed)
    };

    let mut parsed = Url::parse(&with_scheme).ok()?;
    if parsed.scheme() != "http" {
        return None;
    }

    match parsed.host()? {
        Host::Domain(d) if d.eq_ignore_ascii_case("localhost") => {
            let _ = parsed.set_host(Some("127.0.0.1"));
        }
        Host::Ipv4(ip) if ip.is_unspecified() => {
            let _ = parsed.set_host(Some("127.0.0.1"));
        }
        Host::Ipv6(ip) if ip.is_unspecified() => {
            let _ = parsed.set_host(Some("127.0.0.1"));
        }
        host if !is_loopback_host(&host) => {
            return None;
        }
        _ => {}
    }

    let port = parsed.port().unwrap_or(11434);
    let _ = parsed.set_port(Some(port));
    parsed.set_path("");
    parsed.set_query(None);
    parsed.set_fragment(None);

    Some(parsed.to_string().trim_end_matches('/').to_string())
}

fn normalize_models(values: impl IntoIterator<Item = String>) -> Vec<String> {
    let mut set = BTreeSet::new();
    for value in values {
        let trimmed = value.trim();
        if !trimmed.is_empty() {
            set.insert(trimmed.to_string());
        }
    }
    set.into_iter().collect()
}

fn merge_models_with_running_first(running: &[String], installed: &[String]) -> Vec<String> {
    let mut ordered = Vec::new();
    let mut seen = HashSet::new();

    for model in running {
        let trimmed = model.trim();
        if !trimmed.is_empty() && seen.insert(trimmed.to_string()) {
            ordered.push(trimmed.to_string());
        }
    }
    for model in installed {
        let trimmed = model.trim();
        if !trimmed.is_empty() && seen.insert(trimmed.to_string()) {
            ordered.push(trimmed.to_string());
        }
    }

    ordered
}

pub fn extract_ollama_model_names(payload: &Value) -> Vec<String> {
    let Some(models) = payload.get("models").and_then(Value::as_array) else {
        return Vec::new();
    };
    let names = models.iter().filter_map(|entry| {
        if let Some(s) = entry.as_str() {
            return Some(s.to_string());
        }
        entry
            .get("name")
            .and_then(Value::as_str)
            .or_else(|| entry.get("model").and_then(Value::as_str))
            .map(ToString::to_string)
    });
    normalize_models(names)
}

pub fn extract_openai_model_ids(payload: &Value) -> Vec<String> {
    let Some(data) = payload.get("data").and_then(Value::as_array) else {
        return Vec::new();
    };
    let ids = data.iter().filter_map(|entry| {
        if let Some(s) = entry.as_str() {
            return Some(s.to_string());
        }
        entry
            .get("id")
            .and_then(Value::as_str)
            .map(ToString::to_string)
    });
    normalize_models(ids)
}

async fn get_json(client: &reqwest::Client, url: &str) -> Option<Value> {
    let resp = client
        .get(url)
        .header(reqwest::header::ACCEPT, "application/json")
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let text = resp.text().await.ok()?;
    serde_json::from_str::<Value>(&text).ok()
}

async fn get_ok(client: &reqwest::Client, url: &str) -> bool {
    match client.get(url).send().await {
        Ok(resp) => resp.status().is_success(),
        Err(_) => false,
    }
}

pub async fn probe_ollama_root(
    client: &reqwest::Client,
    root: &str,
) -> Option<DiscoveredLocalServer> {
    let root = root.trim_end_matches('/');
    let tags_url = format!("{}/api/tags", root);
    let ps_url = format!("{}/api/ps", root);

    let (tags_resp, ps_resp) = tokio::join!(
        client
            .get(&tags_url)
            .header(reqwest::header::ACCEPT, "application/json")
            .send(),
        client
            .get(&ps_url)
            .header(reqwest::header::ACCEPT, "application/json")
            .send(),
    );

    let running_models = match ps_resp {
        Ok(resp) if resp.status().is_success() => resp
            .text()
            .await
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            .map(|v| extract_ollama_model_names(&v))
            .unwrap_or_default(),
        _ => Vec::new(),
    };

    if let Ok(resp) = tags_resp {
        if resp.status().is_success() {
            let installed = resp
                .text()
                .await
                .ok()
                .and_then(|t| serde_json::from_str::<Value>(&t).ok())
                .map(|v| extract_ollama_model_names(&v))
                .unwrap_or_default();
            let models = merge_models_with_running_first(&running_models, &installed);
            return Some(DiscoveredLocalServer {
                id: "ollama".into(),
                provider_id: "ollama".into(),
                name: "Ollama".into(),
                base_url: format!("{}/v1", root),
                kind: "chat".into(),
                models,
                running_models,
            });
        }
    }

    let v1_url = format!("{}/v1/models", root);
    if let Some(v1_json) = get_json(client, &v1_url).await {
        let installed = extract_openai_model_ids(&v1_json);
        let models = merge_models_with_running_first(&running_models, &installed);
        return Some(DiscoveredLocalServer {
            id: "ollama".into(),
            provider_id: "ollama".into(),
            name: "Ollama".into(),
            base_url: format!("{}/v1", root),
            kind: "chat".into(),
            models,
            running_models,
        });
    }

    if !running_models.is_empty() {
        return Some(DiscoveredLocalServer {
            id: "ollama".into(),
            provider_id: "ollama".into(),
            name: "Ollama".into(),
            base_url: format!("{}/v1", root),
            kind: "chat".into(),
            models: running_models.clone(),
            running_models,
        });
    }

    None
}

async fn probe_ollama(
    client: &reqwest::Client,
    custom_ollama_host: Option<&str>,
) -> Option<DiscoveredLocalServer> {
    let mut candidates: Vec<String> = Vec::new();
    let mut push_unique = |root: String| {
        if !candidates.iter().any(|c| c == &root) {
            candidates.push(root);
        }
    };

    if let Some(custom) = custom_ollama_host.and_then(normalize_ollama_host) {
        push_unique(custom);
    }
    if let Ok(env_host) = std::env::var("OLLAMA_HOST") {
        if let Some(normalized) = normalize_ollama_host(&env_host) {
            push_unique(normalized);
        }
    }
    push_unique("http://127.0.0.1:11434".into());
    push_unique("http://[::1]:11434".into());

    for root in candidates {
        if let Some(found) = probe_ollama_root(client, &root).await {
            return Some(found);
        }
    }
    None
}

pub async fn probe_openai_local_server(
    client: &reqwest::Client,
    id: &str,
    provider_id: &str,
    name: &str,
    roots: &[String],
    kind: &str,
    allow_health_fallback: bool,
) -> Option<DiscoveredLocalServer> {
    for root in roots {
        let root = root.trim_end_matches('/');
        let models_url = format!("{}/v1/models", root);
        if let Ok(resp) = client
            .get(&models_url)
            .header(reqwest::header::ACCEPT, "application/json")
            .send()
            .await
        {
            if resp.status().is_success() {
                let models = resp
                    .text()
                    .await
                    .ok()
                    .and_then(|t| serde_json::from_str::<Value>(&t).ok())
                    .map(|v| extract_openai_model_ids(&v))
                    .unwrap_or_default();
                return Some(DiscoveredLocalServer {
                    id: id.into(),
                    provider_id: provider_id.into(),
                    name: name.into(),
                    base_url: format!("{}/v1", root),
                    kind: kind.into(),
                    models,
                    running_models: Vec::new(),
                });
            }
        }

        if allow_health_fallback && get_ok(client, &format!("{}/health", root)).await {
            return Some(DiscoveredLocalServer {
                id: id.into(),
                provider_id: provider_id.into(),
                name: name.into(),
                base_url: format!("{}/v1", root),
                kind: kind.into(),
                models: Vec::new(),
                running_models: Vec::new(),
            });
        }
    }

    None
}

pub async fn discover_local_ai_servers(
    timeout_ms: Option<u64>,
    custom_ollama_host: Option<String>,
) -> Vec<DiscoveredLocalServer> {
    let clamped_timeout = timeout_ms
        .unwrap_or(DEFAULT_DISCOVERY_TIMEOUT_MS)
        .clamp(MIN_DISCOVERY_TIMEOUT_MS, MAX_DISCOVERY_TIMEOUT_MS);

    let Ok(client) = build_loopback_client(clamped_timeout) else {
        return Vec::new();
    };

    let lm_studio_roots = vec![
        "http://127.0.0.1:1234".to_string(),
        "http://[::1]:1234".to_string(),
    ];
    let llama_9931_roots = vec![
        "http://127.0.0.1:9931".to_string(),
        "http://[::1]:9931".to_string(),
    ];
    let llama_8080_roots = vec![
        "http://127.0.0.1:8080".to_string(),
        "http://[::1]:8080".to_string(),
    ];
    let jan_roots = vec![
        "http://127.0.0.1:1337".to_string(),
        "http://[::1]:1337".to_string(),
    ];
    let whisper_roots = vec![
        "http://127.0.0.1:8000".to_string(),
        "http://[::1]:8000".to_string(),
    ];

    let (ollama, lm_studio, llama_9931, llama_8080, jan, whisper) = tokio::join!(
        probe_ollama(&client, custom_ollama_host.as_deref()),
        probe_openai_local_server(
            &client,
            "lm-studio",
            "lm-studio",
            "LM Studio",
            &lm_studio_roots,
            "chat",
            false,
        ),
        probe_openai_local_server(
            &client,
            "llama-cpp-9931",
            "llama-cpp",
            "llama.cpp",
            &llama_9931_roots,
            "chat",
            true,
        ),
        probe_openai_local_server(
            &client,
            "llama-cpp-8080",
            "llama-cpp",
            "llama.cpp",
            &llama_8080_roots,
            "chat",
            true,
        ),
        probe_openai_local_server(
            &client,
            "jan",
            "jan",
            "Jan",
            &jan_roots,
            "chat",
            false,
        ),
        probe_openai_local_server(
            &client,
            "local-whisper",
            "local-whisper",
            "Yerel Whisper / Speaches",
            &whisper_roots,
            "transcription",
            true,
        ),
    );

    [ollama, lm_studio, llama_9931, llama_8080, jan, whisper]
        .into_iter()
        .flatten()
        .collect()
}

pub async fn execute_local_http_request(req: LocalHttpRequest) -> Result<LocalHttpResponse, String> {
    let parsed_url = validate_loopback_url(&req.url)?;

    let method_upper = req.method.trim().to_ascii_uppercase();
    if !matches!(
        method_upper.as_str(),
        "GET" | "POST" | "PUT" | "DELETE" | "HEAD" | "OPTIONS"
    ) {
        return Err(format!("Desteklenmeyen HTTP metodu: {}", req.method));
    }
    let method = reqwest::Method::from_bytes(method_upper.as_bytes())
        .map_err(|e| format!("Gecersiz HTTP metodu: {}", e))?;

    let mut header_map = HeaderMap::new();
    for (k, v) in &req.headers {
        let lower = k.trim().to_ascii_lowercase();
        // Never forward Origin/Referer/Host headers — Ollama rejects WebView Origin with HTTP 403.
        if matches!(lower.as_str(), "origin" | "referer" | "host" | "content-length") {
            continue;
        }
        if let (Ok(name), Ok(val)) = (
            HeaderName::from_bytes(k.trim().as_bytes()),
            HeaderValue::from_str(v),
        ) {
            header_map.insert(name, val);
        }
    }

    let body_bytes: Option<Vec<u8>> = if let Some(b64) = req.body_base64 {
        let decoded = base64::engine::general_purpose::STANDARD
            .decode(b64.trim())
            .map_err(|e| format!("Base64 govde cozumlenemedi: {}", e))?;
        Some(decoded)
    } else {
        req.body.map(|s| s.into_bytes())
    };

    let timeout_ms = req
        .timeout_ms
        .unwrap_or(DEFAULT_HTTP_TIMEOUT_MS)
        .clamp(MIN_DISCOVERY_TIMEOUT_MS, MAX_HTTP_TIMEOUT_MS);
    let client = build_loopback_client(timeout_ms)?;

    let mut target_urls: Vec<Url> = Vec::new();
    if let Some(ipv4) = rewrite_localhost_to_ipv4(&parsed_url) {
        target_urls.push(ipv4);
        if let Some(ipv6) = rewrite_localhost_to_ipv6(&parsed_url) {
            target_urls.push(ipv6);
        }
    } else {
        target_urls.push(parsed_url);
    }

    let mut last_err: Option<String> = None;
    for candidate_url in target_urls {
        let mut builder = client
            .request(method.clone(), candidate_url)
            .headers(header_map.clone());
        if let Some(ref bytes) = body_bytes {
            builder = builder.body(bytes.clone());
        }

        match builder.send().await {
            Ok(resp) => {
                let status = resp.status().as_u16();
                let mut resp_headers = HashMap::new();
                for (name, value) in resp.headers() {
                    if let Ok(val_str) = value.to_str() {
                        resp_headers.insert(name.as_str().to_string(), val_str.to_string());
                    }
                }
                let text = resp
                    .text()
                    .await
                    .map_err(|e| format!("Yanit govdesi okunamadi: {}", e))?;
                return Ok(LocalHttpResponse {
                    status,
                    headers: resp_headers,
                    body: text,
                });
            }
            Err(e) => {
                last_err = Some(format!("Yerel sunucu baglanti hatasi: {}", e));
                if e.is_timeout() {
                    break;
                }
            }
        }
    }

    Err(last_err.unwrap_or_else(|| "Yerel sunucuya baglanilamadi.".into()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    async fn spawn_mock_http_server(
        handler: impl Fn(String) -> (u16, &'static str, String) + Send + Sync + 'static,
    ) -> (String, tokio::task::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handler = std::sync::Arc::new(handler);

        let handle = tokio::spawn(async move {
            for _ in 0..8 {
                let Ok((mut stream, _)) = listener.accept().await else {
                    break;
                };
                let handler = std::sync::Arc::clone(&handler);
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 16384];
                    let n = stream.read(&mut buf).await.unwrap_or(0);
                    let raw_req = String::from_utf8_lossy(&buf[..n]).to_string();
                    let (status, content_type, body) = handler(raw_req);
                    let reason = match status {
                        200 => "OK",
                        403 => "Forbidden",
                        404 => "Not Found",
                        _ => "Error",
                    };
                    let resp = format!(
                        "HTTP/1.1 {} {}\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        status,
                        reason,
                        content_type,
                        body.len(),
                        body
                    );
                    let _ = stream.write_all(resp.as_bytes()).await;
                    let _ = stream.shutdown().await;
                });
            }
        });

        (format!("http://127.0.0.1:{}", addr.port()), handle)
    }

    #[test]
    fn normalize_ollama_host_handles_env_variants_and_rejects_remote() {
        assert_eq!(
            normalize_ollama_host("http://localhost:11434/v1"),
            Some("http://127.0.0.1:11434".into())
        );
        assert_eq!(
            normalize_ollama_host("0.0.0.0:11435"),
            Some("http://127.0.0.1:11435".into())
        );
        assert_eq!(
            normalize_ollama_host(":11436"),
            Some("http://127.0.0.1:11436".into())
        );
        assert_eq!(
            normalize_ollama_host("[::]:11437"),
            Some("http://127.0.0.1:11437".into())
        );
        assert_eq!(
            normalize_ollama_host("http://127.0.0.1:11438/api/tags"),
            Some("http://127.0.0.1:11438".into())
        );
        assert_eq!(normalize_ollama_host("https://evil.example.com:11434"), None);
        assert_eq!(normalize_ollama_host("http://192.168.1.50:11434"), None);
        assert_eq!(normalize_ollama_host(""), None);
    }

    #[test]
    fn validate_loopback_url_enforces_strict_loopback_http_only() {
        assert!(validate_loopback_url("http://localhost:11434/api/tags").is_ok());
        assert!(validate_loopback_url("http://127.0.0.1:8000/v1/audio/transcriptions").is_ok());
        assert!(validate_loopback_url("http://[::1]:1234/v1/models").is_ok());

        assert!(validate_loopback_url("https://localhost:11434/api/tags").is_err());
        assert!(validate_loopback_url("http://example.com/v1/models").is_err());
        assert!(validate_loopback_url("http://192.168.1.10:11434/api/tags").is_err());
        assert!(validate_loopback_url("http://0.0.0.0:11434/api/tags").is_err());
        assert!(validate_loopback_url("file:///etc/passwd").is_err());
        assert!(validate_loopback_url("   ").is_err());
    }

    #[tokio::test]
    async fn probe_ollama_root_merges_ps_running_models_first_and_ignores_origin() {
        let (root, handle) = spawn_mock_http_server(|raw| {
            // Simulate Ollama's strict CORS check that rejects WebView2 Origin header
            if raw.to_ascii_lowercase().contains("\norigin:") {
                return (403, "text/plain", "forbidden origin".into());
            }
            if raw.starts_with("GET /api/tags ") {
                (
                    200,
                    "application/json",
                    r#"{"models":[{"name":"llama3.1:8b"},{"name":"qwen3.5:9b"},{"name":"gemma3:4b"}]}"#.into(),
                )
            } else if raw.starts_with("GET /api/ps ") {
                (
                    200,
                    "application/json",
                    r#"{"models":[{"name":"qwen3.5:9b"}]}"#.into(),
                )
            } else {
                (404, "text/plain", "not found".into())
            }
        })
        .await;

        let client = build_loopback_client(2000).unwrap();
        let found = probe_ollama_root(&client, &root)
            .await
            .expect("expected Ollama to be discovered");

        assert_eq!(found.provider_id, "ollama");
        assert_eq!(found.base_url, format!("{}/v1", root));
        assert_eq!(found.running_models, vec!["qwen3.5:9b"]);
        assert_eq!(
            found.models,
            vec!["qwen3.5:9b", "gemma3:4b", "llama3.1:8b"]
        );

        handle.abort();
    }

    #[tokio::test]
    async fn probe_ollama_root_falls_back_to_v1_models_when_tags_404() {
        let (root, handle) = spawn_mock_http_server(|raw| {
            if raw.starts_with("GET /v1/models ") {
                (
                    200,
                    "application/json",
                    r#"{"data":[{"id":"mistral:latest"},{"id":"codellama:7b"}]}"#.into(),
                )
            } else {
                (404, "text/plain", "not found".into())
            }
        })
        .await;

        let client = build_loopback_client(2000).unwrap();
        let found = probe_ollama_root(&client, &root)
            .await
            .expect("expected Ollama /v1/models fallback");

        assert_eq!(found.models, vec!["codellama:7b", "mistral:latest"]);
        assert!(found.running_models.is_empty());

        handle.abort();
    }

    #[tokio::test]
    async fn probe_openai_local_server_handles_models_and_health_fallback() {
        let (root, handle) = spawn_mock_http_server(|raw| {
            if raw.starts_with("GET /health ") {
                (200, "application/json", r#"{"status":"ok"}"#.into())
            } else {
                (404, "text/plain", "not found".into())
            }
        })
        .await;

        let client = build_loopback_client(2000).unwrap();
        let found = probe_openai_local_server(
            &client,
            "local-whisper",
            "local-whisper",
            "Yerel Whisper / Speaches",
            &[root.clone()],
            "transcription",
            true,
        )
        .await
        .expect("expected health fallback discovery");

        assert_eq!(found.kind, "transcription");
        assert_eq!(found.base_url, format!("{}/v1", root));
        assert!(found.models.is_empty());

        handle.abort();
    }

    #[tokio::test]
    async fn execute_local_http_request_strips_origin_and_supports_post_and_base64() {
        let (root, handle) = spawn_mock_http_server(|raw| {
            if raw.to_ascii_lowercase().contains("\norigin:") {
                return (403, "text/plain", "origin must be stripped".into());
            }
            if raw.starts_with("POST /v1/audio/transcriptions ") {
                (200, "application/json", r#"{"text":"merhaba dunya"}"#.into())
            } else {
                (200, "application/json", r#"{"ok":true}"#.into())
            }
        })
        .await;

        let mut headers = HashMap::new();
        headers.insert("Origin".into(), "http://tauri.localhost".into());
        headers.insert("Content-Type".into(), "application/octet-stream".into());

        let resp = execute_local_http_request(LocalHttpRequest {
            url: format!("{}/v1/audio/transcriptions", root),
            method: "POST".into(),
            headers,
            body: None,
            body_base64: Some(base64::engine::general_purpose::STANDARD.encode(b"wavbytes")),
            timeout_ms: Some(3000),
        })
        .await
        .expect("local_http_request should succeed");

        assert_eq!(resp.status, 200);
        assert_eq!(resp.body, r#"{"text":"merhaba dunya"}"#);

        handle.abort();
    }
}
