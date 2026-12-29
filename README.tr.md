<div align="center">
  <a href="https://github.com/metsanchez/MeetBrief">
    <img src="./assets/github-banner-tr.png" alt="MeetBrief — Ayrık AI Toplantı Not Stüdyosu" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme, 17 bulut ve yerel AI sağlayıcısında bağımsız ayrık Chat/STT yönlendirmesi, CORS ayarı gerektirmeyen Ollama/Whisper keşfi, canlı model seçici, tek tıkla şablon dönüştürme, 8 dışa aktarma biçimi ve işlem sonrası otomatik ses temizleme (diskte 0 B kalır) sunan %100 ücretsiz MIT masaüstü toplantı stüdyosu.</strong>
  </p>

  <p>
    Toplantıya bot katılmaz, ücretli Pro katmanı yoktur. Ollama + Yerel Whisper ile %100 çevrimdışı veya kendi API anahtarınızla (BYOK) çalışır; tam İngilizce ve Türkçe masaüstü arayüzü içerir.
  </p>

  <p>
    🌐 <a href="./README.md">English</a> · <strong>Türkçe</strong>
  </p>

  <p>
    <a href="https://github.com/metsanchez/MeetBrief/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/metsanchez/MeetBrief/release.yml?style=flat-square&label=Release&logo=githubactions&logoColor=white" alt="Release Workflow" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/metsanchez/MeetBrief?style=flat-square&color=34D399" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Tauri-v2-38BDF8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Core-F97316?style=flat-square&logo=rust&logoColor=white" alt="Rust Core" />
    <img src="https://img.shields.io/badge/React%2019-TypeScript-0284C7?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-64748B?style=flat-square" alt="Windows, macOS, Linux" />
  </p>

  <p>
    <a href="https://metsanchez.github.io/MeetBrief/?lang=tr"><strong>Web Sitesi</strong></a> ·
    <a href="#meetbrief-diğer-araçlarla-nasıl-karşılaştırılır"><strong>Karşılaştırma</strong></a> ·
    <a href="#gizlilik-ve-güvenlik"><strong>Gizlilik ve Güvenlik</strong></a> ·
    <a href="#özellikler"><strong>Özellikler</strong></a> ·
    <a href="#kurulum"><strong>Kurulum</strong></a> ·
    <a href="#yapay-zeka-sağlayıcıları"><strong>AI Sağlayıcıları</strong></a> ·
    <a href="#toplantı-algılama"><strong>Toplantı Algılama</strong></a> ·
    <a href="#kısayollar"><strong>Kısayollar</strong></a>
  </p>
</div>

---

## Uygulamadan Görüntüler

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./site/screenshots/tr/capture.png" alt="MeetBrief Kayıt Stüdyosu" width="100%" /><br />
      <sub><strong>Kayıt Stüdyosu</strong> — Canlı seviye ölçer, şablonlar ve 0 B geçici ses</sub>
    </td>
    <td align="center" width="33%">
      <img src="./site/screenshots/tr/notes.png" alt="MeetBrief Notlar ve AI Dönüştürme" width="100%" /><br />
      <sub><strong>Notlar ve Dönüştürme</strong> — Obsidian Markdown, görevler ve 8 dışa aktarma</sub>
    </td>
    <td align="center" width="33%">
      <img src="./site/screenshots/tr/settings.png" alt="MeetBrief Ayrık AI Ayarları" width="100%" /><br />
      <sub><strong>Ayrık AI Ayarları</strong> — CORS'suz Ollama/Whisper keşfi ve canlı modeller</sub>
    </td>
  </tr>
</table>

---

## Neden MeetBrief?

- **Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme:** Windows, macOS ve Linux'taki yerel Obsidian vault klasörlerinizi (`obsidian.json`) otomatik algılar; temiz YAML frontmatter, Obsidian vurgu kutuları (`> [!summary]`, `> [!todo]`, `> [!success]`) ve tıklanabilir `- [ ]` görevleriyle doğrudan `.md` dosyası yazar — geçici WAV parçaları not kaydedildiği anda otomatik silinir (`0 B` kalır).
- **CORS ayarı gerektirmeyen yerel keşif ve canlı model seçici:** İstediğiniz konuşma tanıma motorunu (Yerel Whisper, Groq, OpenAI, Gemini, Together, Azure) **17 hazır sağlayıcı** arasından dilediğiniz LLM ile eşleştirin. Yerel Ollama ile Windows'ta `OLLAMA_ORIGINS=*` ayarı gerekmeden kutudan çıktığı gibi çalışır, tüm sağlayıcılardan güncel modelleri otomatik çeker ve DeepSeek / Qwen3.5 modellerindeki `<think>` etiketlerini temizler.
- **Tek tıkla hazır mesajlar + 8 dışa aktarma biçimi:** Her toplantı notunu tek tıkla **Slack / Teams özeti**, **Jira / Linear görevi**, **Takip E-postası**, **Yönetici Özeti** veya **EN / TR çevirisi** formatına dönüştürün; Markdown, bağımsız HTML, PDF, düz metin, Slack/Teams metni, Jira/Linear kopyası, SRT altyazı veya Obsidian Vault olarak dışa aktarın.
- **%100 ücretsiz MIT, tam EN / TR masaüstü arayüzü:** Tüm toplantılardaki görevleri toplayan **Görevler Merkezi**, **9 formatta ses dosyası içe aktarma**, **yarım kalan kayıt kurtarma** ve anlık İngilizce/Türkçe arayüz geçişi içerir — Pro ödeme duvarı veya toplantıya katılan bot yoktur.

---

## MeetBrief Diğer Araçlarla Nasıl Karşılaştırılır?

| Özellik | **MeetBrief** | **Granola** | **Meetily** | **Hyprnote / Anarlog** |
| :--- | :---: | :---: | :---: | :---: |
| **Lisans ve Ücret** | **%100 Ücretsiz MIT (Pro duvarı yok)** | Kapalı kaynak ($18/ay+) | Açık kaynak + ücretli Pro | Açık kaynak (AGPL/Pro) |
| **Toplantı Botu Yok** | ✅ Yerel masaüstü | ✅ Yerel masaüstü | ✅ Yerel masaüstü | ✅ Yerel masaüstü |
| **Obsidian Vault Otomatik Algılama ve Tek Tıkla Eşitleme** | ✅ `obsidian.json` algılar + YAML + callout | ❌ Kapalı bulut | ❌ Yalnızca manuel kopya | ⚠️ Uygulama içi depolama |
| **Bağımsız Ayrık Chat/STT (17 Sağlayıcı) + CORS'suz Yerel Keşif** | ✅ Her STT + her LLM + canlı model çekme | ❌ Yönetilen bulut | ⚠️ Sabit yerel Whisper + LLM | ⚠️ Sınırlı seçenek |
| **Diskte 0 B Geçici Ses** | ✅ Kayıtta otomatik silinir | ❌ Bulut işleme | ❌ Ses kaydını tutar | ⚠️ Yapılandırılabilir |
| **Görevler Merkezi + 9 Format İçe Aktarma + Kayıt Kurtarma** | ✅ Tümü yerleşik | ❌ İçe aktarma / yerel merkez yok | ❌ Temel not listesi | ⚠️ Kısmi |
| **Tek Tıkla Dönüştürme & 8 Dışa Aktarma (Jira / Linear & SRT dahil)** | ✅ 6 AI dönüştürme + 8 dışa aktarma | ⚠️ Yalnızca şablon | ❌ Temel dışa aktarma | ⚠️ Sınırlı dışa aktarma |
| **Tam EN / TR Masaüstü Arayüzü** | ✅ Anlık EN / TR geçişi | ❌ Yalnızca İngilizce | ❌ Yalnızca İngilizce | ❌ Yalnızca İngilizce |
| **Platformlar** | Windows, macOS (ARM64 + Intel), Linux | macOS, Windows | macOS, Windows | macOS (öncelikli) |

---

## Gizlilik ve Güvenlik

MeetBrief, toplantı kayıtlarını başka bir buluta yüklemeden veya diskte büyük ses dosyaları biriktirmeden çalışacak şekilde tasarlandı.

- **Geçici ses dosyaları otomatik silinir:** Kayıt sırasında oluşan ses parçaları yalnızca işlem bitene kadar `~/.meetbrief/recordings/` altında tutulur. Markdown not kaydedildiği anda (veya kayıt iptal edildiğinde) bu parçalar ve oturum klasörü cihazdan silinir (`0 B` kalır).
- **Dışarıdan eklenen dosyalara dokunulmaz:** Sürükleyip bıraktığınız veya dosya seçiciyle eklediğiniz kendi ses dosyalarınız olduğu yerde kalır.
- **Sunucu, hesap veya izleme yok:** MeetBrief'e ait bir arka plan servisi yoktur. Notlar düz Markdown olarak `~/.meetbrief/notes/` klasöründe durur.
- **Kendi API anahtarınız (BYOK):** Kendi bulut API anahtarlarınızı doğrudan kullanın; istekler yalnızca seçtiğiniz sağlayıcıya gider.
- **%100 çevrimdışı kullanım:** Ollama, LM Studio, llama.cpp veya Jan'i Yerel Whisper (`faster-whisper` / Speaches) ile eşleştirerek ses ve metni cihaz dışına hiç çıkarmadan kullanabilirsiniz.
- **Kayıt onayı:** Ses kaydı kuralları ülkeye ve mevzuata göre değişir (KVKK, GDPR ve yerel onay yasaları). Kayda başlamadan önce katılımcıları bilgilendirin ve gerekli onayı alın.

---

## Özellikler

### Kayıt
- **Çift kanallı ses yakalama:** **Windows** üzerinde yerel sistem sesi (WASAPI loopback) + mikrofon kaydı kutudan çıktığı gibi çalışır (veya sadece mikrofon modu). **macOS** ve **Linux** üzerinde doğrudan mikrofon kaydı yapılır; sistem sesini birlikte yakalamak için sanal bir ses yönlendirme cihazı (macOS'ta **BlackHole**, Linux'ta **PipeWire / PulseAudio monitor**) kullanılabilir.
- **Duraklatma, devam etme ve canlı seviye ölçer:** Kayıt sırasında sistem ve mikrofon seviyelerini takip edin, kısayolla mikrofonu kapatın.
- **Canlı yer imi:** Görüşme sürerken `Önemli`, `Karar`, `Aksiyon` veya `Soru` etiketiyle zaman damgalı not düşün (`Ctrl/Cmd+Shift+B`).
- **Ses dosyası ekleme:** Elinizdeki `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4` ve `opus` dosyalarını seçerek veya sürükleyip bırakarak metne çevirin.
- **Yarım kalan kayıt kurtarma:** Uygulama beklenmedik şekilde kapanırsa yarım kalan kayıt klasörlerini açılışta gösterir, devam ettirmenizi veya silmenizi sağlar.

### Notlar, Obsidian Eşitleme, Tek Tıkla Dönüştürme ve 8 Dışa Aktarma
- **Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme:** Windows, macOS ve Linux üzerindeki yerel Obsidian vault klasörlerini `obsidian.json` dosyasından otomatik bulur; temiz YAML frontmatter, Obsidian vurgu kutuları (`> [!summary]`, `> [!todo]`, `> [!success]`) ve tıklanabilir `- [ ]` kutucuklarıyla doğrudan `.md` olarak eşitler.
- **Markdown okuyucu:** GFM tabloları, vurgu kutuları, doğrudan diske kaydedilen görev kutucukları, kopyala düğmeli kod blokları ve konuşmacıya göre ayrılmış (`Ben` / `Karşı taraf` veya `You` / `Other`) transkript.
- **Yan yana görünüm:** Sol tarafta notu okurken sağ tarafta transkripti veya yapay zeka panelini açık tutun.
- **Tek tıkla şablon dönüştürme ve notla sohbet:** Toplantıyla ilgili sorular sorun veya notu tek tıkla **Yönetici Özeti**, **Takip E-postası**, **Slack / Teams Mesajı**, **Jira / Linear Görevleri** ya da **EN / TR Çevirisi** formatına dönüştürüp kopyalayın veya doğrudan nota ekleyin.
- **Tüm görevler tek ekranda (`Görevler`):** Farklı toplantı notlarındaki aksiyon maddelerini filtreleyin, arayın, işaretleyin ve kopyalayın.
- **Özel şablonlar ve dil seçimi:** Kendi prompt şablonlarınızı ekleyin, transkripsiyon ve not dilini ayrı seçin, özel terim listesiyle tanıma kalitesini artırın.
- **Sabitleme ve 8 dışa aktarma biçimi:** Önemli notları başa sabitleyin; **Obsidian vault**'una tek tıkla kopyalayın veya **Markdown (`.md`)**, **bağımsız HTML (`.html`)**, **PDF**, **düz metin (`.txt`)**, **Slack / Teams metni**, **Jira / Linear tek tık kopya** ve **SRT altyazı (`.srt`)** olarak kaydedin.

### Masaüstü Kullanımı
- **Tam EN / TR dil seçici:** Sol menü altından veya Ayarlar'dan tüm uygulama arayüzünü anında İngilizce ve Türkçe arasında değiştirin.
- **Koyu ve açık tema:** Ayarlar ekranında canlı önizlemeyle geçiş yapabilirsiniz.
- **Komut paleti (`Ctrl/Cmd+K`):** Not arama, kayıt başlatma/durdurma, dosya ekleme ve ekran geçişleri için.
- **Yüzen kayıt çubuğu ve sistem tepsisi:** Başka ekrandayken kaydı duraklatın, mikrofonu kapatın veya kaydı bitirin.
- **Kurulum sihirbazı:** Bulut sağlayıcılarını veya otomatik keşfedilen yerel sunucuları birkaç adımda ayarlayın.

---

## Kurulum

Hazır **v0.2.2 beta** kurulum paketlerini [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases) sayfasından indirebilir (Windows `.exe` / `.msi`, macOS Apple Silicon `aarch64.dmg` ve Intel `x64.dmg`, Linux `.AppImage` / `.deb` / `.rpm`) veya kaynaktan derleyebilirsiniz:

```bash
git clone https://github.com/metsanchez/MeetBrief.git
cd MeetBrief
npm install
```

Geliştirme modunda başlatın:

```bash
npm run tauri dev
```

Kurulum paketi oluşturun (imzasız v0.2.2 beta):

```bash
npm run tauri build
```

Paketler `src-tauri/target/release/bundle/` altında oluşur.

### İlk Açılış Notu (İmzasız v0.2.2 Beta)

v0.2.2 beta paketleri imzasız olduğu için ilk açılışta işletim sistemi güvenlik uyarısı gösterebilir:

- **Windows (SmartScreen):** **Ek bilgi** -> **Yine de çalıştır** seçeneğine tıklayın.
- **macOS (Gatekeeper — Apple Silicon ve Intel):** Uygulamayı `/Applications` klasörüne taşıdıktan sonra Terminal'de karantina işaretini kaldırın:
  ```bash
  xattr -cr /Applications/MeetBrief.app
  ```
  Alternatif olarak **Sistem Ayarları -> Gizlilik ve Güvenlik -> Yine de Aç** adımını kullanabilirsiniz.

Ayrıntılı ilk çalıştırma listesi için [`docs/install-first-run.tr.md`](./docs/install-first-run.tr.md) dosyasına bakabilirsiniz.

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

MeetBrief **17 hazır sağlayıcı** içerir. Not üretimi (Chat) ve transkripsiyon (STT) için **farklı sağlayıcıları** ayrı ayrı ayarlayabilirsiniz. **Ayarlar -> Yapay Zeka (API)** ekranından yerel Rust loopback köprüsüyle çalışan yerel sunucuları (`Ollama`, `LM Studio`, `llama.cpp`, `Jan`, `Yerel Whisper`) Windows'ta `OLLAMA_ORIGINS=*` ayarı gerekmeden otomatik tarayabilir, **güncel model listesini her seçili sağlayıcıdan canlı olarak çekip** eski varsayılanlara takılmadan kullanabilir ve DeepSeek / Qwen3.5 gibi akıl yürütme modellerini (`<think>` temizleme) sorunsuz çalıştırabilirsiniz.

### Bulut Sağlayıcıları

| Sağlayıcı | Not Üretimi | Transkripsiyon | Örnek Modeller (veya Canlı Liste) |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | `gpt-6.2-sol` (Chat), `gpt-4o-transcribe` (STT) |
| **Anthropic** | ✅ | — | Messages API (`claude-sonnet-5-6`) |
| **Google Gemini** | ✅ | ✅ | OpenAI-uyumlu uç nokta (`gemini-3.8-flash`) |
| **OpenRouter** | ✅ | ✅* | Tek anahtarla 200+ model (`anthropic/claude-sonnet-5-6`) |
| **Groq** | ✅ | ✅ | `openai/gpt-oss-120b` / `llama-3.3-70b-versatile`, `whisper-large-v3-turbo` |
| **DeepSeek** | ✅ | — | `deepseek-flash` |
| **Mistral AI** | ✅ | — | `mistral-large-latest` |
| **Together AI** | ✅ | ✅ | Açık LLM'ler ve `openai/whisper-large-v3` |
| **xAI (Grok)** | ✅ | — | `grok-4.7` |
| **Azure OpenAI** | ✅ | ✅ | Özel deployment adresi (`gpt-6.2-sol`, `whisper`) ve `api-version` |
| **Custom (OpenAI-uyumlu)** | ✅ | ✅ | Herhangi bir `/v1` adresi veya şirket içi proxy |

<sub>* OpenRouter'da ses transkripsiyonu seçilen modele göre değişir. Bunun için ayrı transkripsiyon sağlayıcısından Groq, OpenAI veya Yerel Whisper seçilmesi daha sağlıklıdır.</sub>

### Yerel / Çevrimdışı Sağlayıcılar (API anahtarı gerekmez)

| Sunucu | Varsayılan Adres | Not Üretimi | Transkripsiyon | Örnek Model (Otomatik Keşif) |
| :--- | :--- | :---: | :---: | :--- |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — | `qwen3.5:9b` (canlı otomatik keşif) |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — | Yüklü yerel model |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — | Yüklü GGUF model |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — | `qwen3.5:9b` |
| **Yerel Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ | `large-v3-turbo` |

**Sık kullanılan kombinasyonlar:**
- **%100 çevrimdışı:** Notlar için `Ollama` (`qwen3.5:9b`, otomatik keşif) + transkripsiyon için `Yerel Whisper` (`large-v3-turbo`)
- **Hızlı bulut:** Notlar için `OpenRouter` (`anthropic/claude-sonnet-5-6`) + transkripsiyon için `Groq` (`whisper-large-v3-turbo`)
- **İş / kurumsal:** Notlar için `Anthropic` (`claude-sonnet-5-6`) + transkripsiyon için `OpenAI` (`gpt-4o-transcribe`) veya `Azure OpenAI`

---

## Toplantı Algılama

MeetBrief **15 masaüstü ve tarayıcı toplantı uygulamasını** fark edip tek seferlik bildirim gösterir (Ayarlar'dan kapatılabilir):

- **Masaüstü (6):** Zoom, Microsoft Teams, Discord, Slack, Webex, Loom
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
    E --> F["Geçici Ses Dosyaları Silinir (0 B)"]
    E --> G["Not Okuyucu, Dönüştürme ve AI Sohbet"]
    E --> H["Görevler Ekranı"]
    E --> I["Obsidian Otomatik Eşitleme ve 8 Dışa Aktarma"]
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

- **Katkı:** [`CONTRIBUTING.tr.md`](./CONTRIBUTING.tr.md)
- **Güvenlik:** [`SECURITY.tr.md`](./SECURITY.tr.md)
- **Davranış kuralları:** [`CODE_OF_CONDUCT.tr.md`](./CODE_OF_CONDUCT.tr.md)
- **Kurulum ve ilk çalıştırma:** [`docs/install-first-run.tr.md`](./docs/install-first-run.tr.md)
- **Sürüm notları:** [`CHANGELOG.md`](./CHANGELOG.md)
- **Lisans:** [MIT](./LICENSE) © Metehan Yanık

<br />

<div align="center">
  <img src="./public/meetbrief-icon.png" alt="MeetBrief Logo" width="48" height="48" />
  <br />
  <sub>Tauri 2 · Rust · React 19 · TypeScript.</sub>
</div>
