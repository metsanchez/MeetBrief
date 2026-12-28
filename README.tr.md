<div align="center">
  <a href="https://github.com/metsanchez/zoominout">
    <img src="./assets/github-banner.png" alt="MeetBrief — Local-First AI Meeting Recorder & Note Studio" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Toplantı sesinizi çift kanallı yakalayan, bulut veya %100 yerel yapay zekâ modelleriyle yapılandırılmış Markdown notlara dönüştüren açık kaynak masaüstü uygulaması.</strong>
  </p>

  <p>
    🌐 <a href="./README.md">English</a> · <strong>Türkçe</strong>
  </p>

  <p>
    <a href="https://github.com/metsanchez/zoominout/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/zoominout/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/zoominout?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="#-neden-meetbrief"><strong>Neden MeetBrief?</strong></a> ·
    <a href="#-öne-çıkan-özellikler"><strong>Özellikler</strong></a> ·
    <a href="#-evrensel-ai-sağlayıcıları"><strong>AI Sağlayıcıları</strong></a> ·
    <a href="#-toplantı-algılama"><strong>Platform Algılama</strong></a> ·
    <a href="#%EF%B8%8F-mimari"><strong>Mimari</strong></a> ·
    <a href="#-kurulum-ve-geliştirme"><strong>Kurulum</strong></a> ·
    <a href="#-gizlilik-ve-byok"><strong>Gizlilik & BYOK</strong></a>
  </p>
</div>

---

## ✨ Neden MeetBrief?

Çoğu toplantı asistanı sesi kendi bulutuna yükler, abonelik ister veya ağır Electron süreçleriyle RAM tüketir. **MeetBrief**, hafif **Tauri 2 + Rust** çekirdeğiyle yerel-öncelikli, hızlı ve tamamen sizin kontrolünüzde bir stüdyo deneyimi sunar.

| | |
| :--- | :--- |
| **⚡ Native Performans** | Rust (`cpal` + Win32) ses/sistem çekirdeği ve bloklamayan `async` Tauri komutları sayesinde arayüz kayıt ve tarama sırasında donmaz. |
| **🔒 Yerel-Öncelikli & BYOK** | Tüm kayıtlar ve Markdown notlar cihazınızda (`~/.meetbrief/`) kalır. MeetBrief bulutu, hesap veya telemetri yoktur. |
| **🧩 Ayrık AI Mimarisi** | **Not üretimi (Chat)** ve **transkripsiyon (STT)** sağlayıcılarını birbirinden tamamen bağımsız seçin — ör. `OpenRouter + Groq` veya `Ollama + Yerel Whisper`. |
| **🌐 Evrensel Uyumluluk** | 17 bulut & yerel AI preset'i, yerel sunucu otomatik keşfi ve 16 masaüstü/tarayıcı toplantı uygulaması algılama. |

---

## 🚀 Öne Çıkan Özellikler

### Kayıt Stüdyosu
- **Çift kanallı ses yakalama:** Sistem sesi (loopback) + mikrofon aynı anda veya yalnızca mikrofon modu.
- **Duraklat / Devam Et & Canlı VU metre:** Kayıt sırasında mikrofon ve sistem kanalı seviyelerini gerçek zamanlı izleyin.
- **Canlı yer imleri (Bookmark):** `Önemli`, `Karar`, `Aksiyon`, `Soru` etiketleriyle anlık zaman damgalı not alın (`Ctrl/Cmd+Shift+B`).
- **Ses dosyası içe aktarma & sürükle-bırak:** Mevcut `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4`, `opus` dosyalarını tek tıkla transkribe edin.
- **Çökme kurtarma:** Beklenmedik kapanmalarda yarım kalan kayıt parçalarını otomatik bulup kurtarın.

### Editöryal Notlar & AI Asistan
- **Zengin Markdown okuyucu:** GFM tablolar, callout kartları, diske anında kaydedilen interaktif checkbox'lar ve konuşmacı balonlu (`Ben` / `Karşı taraf`) transkript.
- **Yan Yana (Split-View) görünüm:** Solda toplantı notu, sağda transkript veya **AI Asistan**.
- **Toplantı Notu ile AI Sohbet & Yeniden Özetleme:** Notunuz hakkında sorular sorun; tek tıkla farklı formatlarda yeniden özetleyip nota ekleyin.
- **Global Görevler Merkezi (`Görevler`):** Tüm toplantı notlarındaki aksiyon maddelerini tek ekranda filtreleyin, arayın, işaretleyin ve kopyalayın.
- **Özel toplantı şablonları & çoklu dil:** Transkripsiyon dili, çıktı dili ve terim sözlüğü (`customVocabulary`) desteği.
- **Not sabitleme & çoklu dışa aktarma:** Obsidian Vault, Markdown (`.md`), HTML (`.html`), PDF, Düz Metin (`.txt`), Slack/Teams ve SRT altyazı (`.srt`).

### Modern Masaüstü Deneyimi
- **Studio Koyu & Editöryal Açık temalar** — tek tıkla geçiş ve canlı önizleme.
- **Komut Paleti (`Ctrl/Cmd+K`)** — not arama, kayıt başlatma, dosya içe aktarma ve hızlı gezinme.
- **Yüzen mini kayıt çubuğu & Sistem Tepsisi (Tray)** — başka bir sekmedeyken kaydı duraklatın veya durdurun.
- **Hızlı Kurulum Sihirbazı:** Bulut veya `%100 Yerel & Çevrimdışı` modu birkaç adımda yapılandırın.

---

## 🤖 Evrensel AI Sağlayıcıları

MeetBrief **17 yerleşik sağlayıcı preset'i** ile gelir. **Ayarlar → Yapay Zeka (API)** ekranından tek tıkla **Yerel Sunucuları Tara** ve **Modelleri Getir** özelliklerini kullanabilirsiniz.

### Bulut Sağlayıcıları

| Sağlayıcı | Chat (Not / AI) | Transkripsiyon (STT) | Not |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Varsayılan üretim preset'i (`gpt-4o`, `gpt-4o-transcribe`) |
| **Anthropic** | ✅ | — | Messages API (`claude-sonnet-4-20250514`) |
| **Google Gemini** | ✅ | ✅ | OpenAI-uyumlu endpoint (`gemini-2.0-flash`) |
| **OpenRouter** | ✅ | ✅* | Tek anahtarla 200+ LLM (`anthropic/claude-sonnet-4` vb.) |
| **Groq** | ✅ | ✅ | Ultra hızlı `whisper-large-v3-turbo` + Llama 3.3 |
| **DeepSeek** | ✅ | — | `deepseek-chat` |
| **Mistral AI** | ✅ | — | `mistral-large-latest` |
| **Together AI** | ✅ | ✅ | Open LLM + `openai/whisper-large-v3` |
| **xAI (Grok)** | ✅ | — | `grok-2-latest` |
| **Azure OpenAI** | ✅ | ✅ | Özel deployment URL + `api-version` |
| **Custom (OpenAI-uyumlu)** | ✅ | ✅ | Herhangi bir `/v1` gateway veya şirket içi proxy |

<sub>* OpenRouter üzerinde ses transkripsiyonu model bazında değişebildiğinden, ayrı bir STT sağlayıcısı (Groq, OpenAI veya Yerel Whisper) seçmeniz önerilir.</sub>

### Yerel / Çevrimdışı Sağlayıcılar (API anahtarı gerekmez)

| Sunucu | Varsayılan Adres | Chat | Transkripsiyon (STT) |
| :--- | :--- | :---: | :---: |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — |
| **Yerel Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ |

> **Popüler Ayrık Kombinasyonlar:**
> - **Hız + Kalite:** Not üretimi `OpenRouter` (Claude/GPT/Gemini) + Transkripsiyon `Groq` (`whisper-large-v3-turbo`)
> - **%100 Çevrimdışı / Gizli:** Not üretimi `Ollama` (`llama3.1`) + Transkripsiyon `Yerel Whisper` (`faster-whisper-server` / `Speaches`)
> - **Kurumsal:** Not üretimi `Anthropic` + Transkripsiyon `OpenAI` veya `Azure OpenAI`

---

## 🎯 Toplantı Algılama

MeetBrief **16 toplantı platformunu** otomatik algılar ve kayıt başlatmanızı hatırlatır (bildirimler Ayarlar'dan kapatılabilir):

- **Masaüstü (7):** Zoom · Microsoft Teams · Discord · Slack · Webex · Skype · Loom
- **Tarayıcı (9):** Google Meet · Zoom Web · Teams Web · Jitsi Meet · Whereby · Webex Web · Amazon Chime · BigBlueButton · Gather

**Platforma özgü mimari:** Windows'ta `ToolHelp` + `EnumWindows` + `GetWindowTextW` (sıfır alt süreç, ana UI thread'ini bloklamayan `spawn_blocking`), macOS'ta `ps` + `osascript`, Linux'ta `ps` + `wmctrl`.

---

## 🏗️ Mimari

```mermaid
flowchart LR
    A["Ses Yakalama (Rust / cpal)"] --> B["WAV Parçaları (~/.meetbrief/recordings)"]
    B --> C["Ayrık STT İstemcisi (OpenAI / Groq / Yerel Whisper)"]
    C --> D["Ayrık Chat İstemcisi (17 Cloud & Local LLM)"]
    D --> E["Yerel Markdown Arşivi (~/.meetbrief/notes)"]
    E --> F["GFM Okuyucu & AI Sohbet"]
    E --> G["Global Görevler Merkezi"]
    E --> H["Obsidian Vault / Dışa Aktarma"]
```

---

## 📦 Kurulum ve Geliştirme

```bash
git clone https://github.com/metsanchez/zoominout.git
cd zoominout
npm install
```

Geliştirme modunda çalıştırın:

```bash
npm run tauri dev
```

Üretim derlemesi (imzasız v0.1 beta):

```bash
npm run tauri build
```

> Çıktılar `src-tauri/target/release/bundle/` altında oluşur. v0.1 beta sürümü kod imzası içermez; Windows SmartScreen / macOS Gatekeeper uyarıları beklenen davranıştır.

<details>
<summary><strong>İşletim sistemi önkoşulları ve manuel yapılandırma</strong></summary>

| Platform | Önkoşullar |
| :--- | :--- |
| **Windows 10/11** | [Node.js 20+](https://nodejs.org/), [Rust](https://rustup.rs/), MSVC Build Tools (veya MinGW-w64 GNU), WebView2 |
| **macOS 12+** | Node.js 20+, Rust, Xcode Command Line Tools |
| **Linux** | Node.js 20+, Rust, WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`) |

Ayrıntılar: [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/).

Manuel yapılandırma için [`config.example.json`](./config.example.json) dosyasını `~/.meetbrief/config.json` (Windows: `%USERPROFILE%\.meetbrief\config.json`) olarak kopyalayabilir veya doğrudan **Hızlı Kurulum Sihirbazı**'nı kullanabilirsiniz. Önceki `~/.zoomnotetaker` yapılandırmaları otomatik taşınır.

</details>

### Testler

```bash
# Frontend birim ve bileşen testleri (145 test)
npx vitest run

# Rust çekirdek testleri (12 test)
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

---

## ⌨️ Klavye Kısayolları

| Kısayol | Kapsam | İşlev |
| :--- | :--- | :--- |
| `Ctrl/Cmd + Shift + R` | Global | Kaydı başlat / durdur |
| `Ctrl/Cmd + Shift + P` | Global | Kaydı duraklat / devam ettir |
| `Ctrl/Cmd + Shift + M` | Global | Mikrofonu sessize al / aç |
| `Ctrl/Cmd + Shift + B` | Global | Canlı yer imi (Önemli) ekle |
| `Ctrl/Cmd + K` | Uygulama içi | Komut paletini aç |
| `Ctrl/Cmd + S` | Ayarlar / Not düzenle | Değişiklikleri kaydet |

---

## 🔒 Gizlilik ve BYOK

- API anahtarlarınız ve yapılandırmanız yalnızca yerel `~/.meetbrief/config.json` dosyasında saklanır.
- Ses kayıtları ve Markdown notlar cihazınızda tutulur; üçüncü taraf bir MeetBrief sunucusuna hiçbir veri gönderilmez.
- Transkripsiyon ve özetleme istekleri yalnızca sizin seçtiğiniz sağlayıcıya (veya `localhost`'taki yerel model sunucunuza) gider.
- Gerçek anahtarları asla commit etmeyin (`.gitignore` korumalıdır).

---

## 🤝 Katkı, Güvenlik ve Lisans

- **Katkı:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Güvenlik bildirimi:** [`SECURITY.md`](./SECURITY.md)
- **Davranış kuralları:** [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Sürüm notları:** [`CHANGELOG.md`](./CHANGELOG.md)
- **Lisans:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Tauri 2 · Rust · React 19 · TypeScript ile geliştirildi.</sub>
</div>
