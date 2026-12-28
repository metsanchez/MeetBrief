<div align="center">
  <a href="https://github.com/metsanchez/meetbrief">
    <img src="./assets/github-banner.png" alt="MeetBrief — Toplantı Ses Kaydı ve AI Not Uygulaması" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Toplantı sesini çift kanallı kaydedip düzenli Markdown notlara çeviren, iş bittikten sonra geçici ses dosyalarını cihazdan otomatik silen açık kaynak masaüstü uygulaması.</strong>
  </p>

  <p>
    🌐 <a href="./README.md">English</a> · <strong>Türkçe</strong>
  </p>

  <p>
    <a href="https://github.com/metsanchez/meetbrief/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/meetbrief/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/meetbrief?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="https://metsanchez.github.io/meetbrief/?lang=tr"><strong>Web Sitesi</strong></a> ·
    <a href="#gizlilik-ve-güvenlik"><strong>Gizlilik ve Güvenlik</strong></a> ·
    <a href="#özellikler"><strong>Özellikler</strong></a> ·
    <a href="#kurulum"><strong>Kurulum</strong></a> ·
    <a href="#yapay-zeka-sağlayıcıları"><strong>AI Sağlayıcıları</strong></a> ·
    <a href="#toplantı-algılama"><strong>Toplantı Algılama</strong></a> ·
    <a href="#mimari"><strong>Mimari</strong></a> ·
    <a href="#kısayollar"><strong>Kısayollar</strong></a>
  </p>
</div>

---

## Gizlilik ve Güvenlik

MeetBrief, toplantı kayıtlarını başka bir buluta yüklemeden veya diskte büyük ses dosyaları biriktirmeden çalışacak şekilde tasarlandı.

- **Geçici ses dosyaları otomatik silinir:** Kayıt sırasında oluşan ses parçaları yalnızca işlem bitene kadar `~/.meetbrief/recordings/` altında tutulur. Markdown not kaydedildiği anda (veya kayıt iptal edildiğinde) bu parçalar ve oturum klasörü cihazdan silinir.
- **Dışarıdan eklenen dosyalara dokunulmaz:** Sürükleyip bıraktığınız veya dosya seçiciyle eklediğiniz kendi ses dosyalarınız olduğu yerde kalır.
- **Sunucu, hesap veya izleme yok:** MeetBrief'e ait bir arka plan servisi yoktur. Notlar düz Markdown olarak `~/.meetbrief/notes/` klasöründe durur.
- **Kendi API anahtarınız (BYOK):** Anahtar ve adres bilgileri yalnızca yerel `~/.meetbrief/config.json` dosyasında saklanır; istekler doğrudan seçtiğiniz sağlayıcıya gider.
- **Tamamen çevrimdışı kullanım:** Ollama, LM Studio, llama.cpp veya Jan'i Yerel Whisper (`faster-whisper-server` / Speaches) ile eşleştirerek ses ve metni cihaz dışına hiç çıkarmadan kullanabilirsiniz.

---

## Özellikler

### Kayıt
- **Çift kanallı ses yakalama:** Sistem sesi (loopback) ve mikrofonu aynı anda veya sadece mikrofonu kaydedin.
- **Duraklatma, devam etme ve canlı seviye ölçer:** Kayıt sırasında sistem ve mikrofon seviyelerini takip edin, kısayolla mikrofonu kapatın.
- **Canlı yer imi:** Görüşme sürerken `Önemli`, `Karar`, `Aksiyon` veya `Soru` etiketiyle zaman damgalı not düşün (`Ctrl/Cmd+Shift+B`).
- **Ses dosyası ekleme:** Elinizdeki `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4` ve `opus` dosyalarını seçerek veya sürükleyip bırakarak metne çevirin.
- **Yarım kalan kayıt kurtarma:** Uygulama beklenmedik şekilde kapanırsa yarım kalan kayıt klasörlerini açılışta gösterir, devam ettirmenizi veya silmenizi sağlar.

### Notlar ve Yapay Zeka Asistanı
- **Markdown okuyucu:** GFM tabloları, vurgu kutuları, doğrudan diske kaydedilen görev kutucukları ve konuşmacıya göre ayrılmış (`Ben` / `Karşı taraf`) transkript.
- **Yan yana görünüm:** Sol tarafta notu okurken sağ tarafta transkripti veya yapay zeka panelini açık tutun.
- **Notla sohbet ve yeniden özetleme:** Toplantıyla ilgili sorular sorun veya notu farklı formatlarda yeniden özetleyip doğrudan nota ekleyin.
- **Tüm görevler tek ekranda (`Görevler`):** Farklı toplantı notlarındaki aksiyon maddelerini filtreleyin, arayın, işaretleyin ve kopyalayın.
- **Özel şablonlar ve dil seçimi:** Kendi prompt şablonlarınızı ekleyin, transkripsiyon ve not dilini ayrı seçin, özel terim listesiyle tanıma kalitesini artırın.
- **Sabitleme ve dışa aktarma:** Önemli notları başa sabitleyin; Obsidian vault'una kopyalayın veya Markdown, HTML, PDF, düz metin, Slack/Teams metni ve SRT altyazı olarak kaydedin.

### Masaüstü Kullanımı
- **Koyu ve açık tema:** Ayarlar ekranında canlı önizlemeyle geçiş yapabilirsiniz.
- **Komut paleti (`Ctrl/Cmd+K`):** Not arama, kayıt başlatma/durdurma, dosya ekleme ve ekran geçişleri için.
- **Yüzen kayıt çubuğu ve sistem tepsisi:** Başka ekrandayken kaydı duraklatın, mikrofonu kapatın veya kaydı bitirin.
- **Kurulum sihirbazı:** Bulut veya yerel modelleri birkaç adımda ayarlayın.

---

## Kurulum

```bash
git clone https://github.com/metsanchez/meetbrief.git
cd meetbrief
npm install
```

Geliştirme modunda başlatın:

```bash
npm run tauri dev
```

Kurulum paketi oluşturun (imzasız v0.1 beta):

```bash
npm run tauri build
```

Paketler `src-tauri/target/release/bundle/` altında oluşur. v0.1 beta imzasız olduğu için Windows SmartScreen ve macOS Gatekeeper uyarıları normaldir.

<details>
<summary><strong>İşletim sistemi gereksinimleri ve manuel ayar</strong></summary>

| Platform | Gereksinimler |
| :--- | :--- |
| **Windows 10/11** | [Node.js 20+](https://nodejs.org/), [Rust](https://rustup.rs/), MSVC Build Tools (veya MinGW-w64 GNU), WebView2 |
| **macOS 12+** | Node.js 20+, Rust, Xcode Command Line Tools |
| **Linux** | Node.js 20+, Rust, WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`) |

Ayrıntılar için [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) sayfasına bakabilirsiniz.

Manuel yapılandırmak isterseniz [`config.example.json`](./config.example.json) dosyasını `~/.meetbrief/config.json` (Windows'ta `%USERPROFILE%\.meetbrief\config.json`) olarak kopyalayabilir veya kurulum sihirbazını kullanabilirsiniz.

</details>

### Testler

```bash
# Arayüz ve servis testleri
npx vitest run

# Rust çekirdek testleri
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

---

## Yapay Zeka Sağlayıcıları

MeetBrief **17 hazır sağlayıcı** içerir. Not üretimi (Chat) ve transkripsiyon (STT) için **farklı sağlayıcıları** ayrı ayrı ayarlayabilirsiniz. **Ayarlar → Yapay Zeka (API)** ekranından çalışan yerel sunucuları tarayabilir ve model listesini doğrudan çekebilirsiniz.

### Bulut Sağlayıcıları

| Sağlayıcı | Not Üretimi | Transkripsiyon | Not |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Varsayılan ayar (`gpt-4o`, `gpt-4o-transcribe`) |
| **Anthropic** | ✅ | — | Messages API (`claude-sonnet-4-20250514`) |
| **Google Gemini** | ✅ | ✅ | OpenAI-uyumlu uç nokta (`gemini-2.0-flash`) |
| **OpenRouter** | ✅ | ✅* | Tek anahtarla 200+ model |
| **Groq** | ✅ | ✅ | Hızlı `whisper-large-v3-turbo` ve Llama 3.3 |
| **DeepSeek** | ✅ | — | `deepseek-chat` |
| **Mistral AI** | ✅ | — | `mistral-large-latest` |
| **Together AI** | ✅ | ✅ | Açık LLM'ler ve `openai/whisper-large-v3` |
| **xAI (Grok)** | ✅ | — | `grok-2-latest` |
| **Azure OpenAI** | ✅ | ✅ | Özel deployment adresi ve `api-version` |
| **Custom (OpenAI-uyumlu)** | ✅ | ✅ | Herhangi bir `/v1` adresi veya şirket içi proxy |

<sub>* OpenRouter'da ses transkripsiyonu seçilen modele göre değişir. Bunun için ayrı transkripsiyon sağlayıcısından Groq, OpenAI veya Yerel Whisper seçilmesi daha sağlıklıdır.</sub>

### Yerel / Çevrimdışı Sağlayıcılar (API anahtarı gerekmez)

| Sunucu | Varsayılan Adres | Not Üretimi | Transkripsiyon |
| :--- | :--- | :---: | :---: |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — |
| **Yerel Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ |

**Sık kullanılan kombinasyonlar:**
- **Hızlı bulut:** Notlar için `OpenRouter` + transkripsiyon için `Groq` (`whisper-large-v3-turbo`)
- **Tamamen çevrimdışı:** Notlar için `Ollama` + transkripsiyon için `Yerel Whisper` (`faster-whisper-server` / `Speaches`)
- **İş / kurumsal:** Notlar için `Anthropic` + transkripsiyon için `OpenAI` veya `Azure OpenAI`

---

## Toplantı Algılama

MeetBrief **16 masaüstü ve tarayıcı toplantı uygulamasını** fark edip tek seferlik bildirim gösterir (Ayarlar'dan kapatılabilir):

- **Masaüstü (7):** Zoom, Microsoft Teams, Discord, Slack, Webex, Skype, Loom
- **Tarayıcı (9):** Google Meet, Zoom Web, Teams Web, Jitsi Meet, Whereby, Webex Web, Amazon Chime, BigBlueButton, Gather

Windows'ta alt süreç çalıştırmadan doğrudan Win32 `ToolHelp` + `EnumWindows` + `GetWindowTextW` çağrıları `spawn_blocking` içinde çalışır; arayüz donmaz. macOS'te `ps` + `osascript`, Linux'ta `ps` + `wmctrl` kullanılır.

---

## Mimari

```mermaid
flowchart LR
    A["Ses Yakalama (Rust / cpal)"] --> B["Geçici WAV Parçaları (~/.meetbrief/recordings)"]
    B --> C["Transkripsiyon İstemcisi (Bulut veya Yerel Whisper)"]
    C --> D["Chat İstemcisi (17 Bulut / Yerel LLM)"]
    D --> E["Markdown Notları (~/.meetbrief/notes)"]
    E --> F["Geçici Ses Dosyaları Silinir"]
    E --> G["Not Okuyucu ve AI Sohbet"]
    E --> H["Görevler Ekranı"]
    E --> I["Obsidian / Dışa Aktarma"]
```

---

## Kısayollar

| Kısayol | Kapsam | İşlev |
| :--- | :--- | :--- |
| `Ctrl/Cmd + Shift + R` | Global | Kaydı başlat / durdur |
| `Ctrl/Cmd + Shift + P` | Global | Kaydı duraklat / devam ettir |
| `Ctrl/Cmd + Shift + M` | Global | Mikrofonu kapat / aç |
| `Ctrl/Cmd + Shift + B` | Global | Canlı yer imi (`Önemli`) ekle |
| `Ctrl/Cmd + K` | Uygulama içi | Komut paletini aç |
| `Ctrl/Cmd + S` | Ayarlar / Not düzenle | Değişiklikleri kaydet |

---

## Katkı, Güvenlik ve Lisans

- **Katkı:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Güvenlik:** [`SECURITY.md`](./SECURITY.md)
- **Davranış kuralları:** [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Sürüm notları:** [`CHANGELOG.md`](./CHANGELOG.md)
- **Lisans:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Tauri 2 · Rust · React 19 · TypeScript.</sub>
</div>
