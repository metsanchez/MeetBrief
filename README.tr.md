<div align="center">
  <a href="https://github.com/metsanchez/MeetBrief">
    <img src="./assets/github-banner-tr.png" alt="MeetBrief — Ayrık AI Toplantı Not Stüdyosu" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <strong>Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme, 21 bulut ve yerel AI sağlayıcısında bağımsız ayrık Chat/STT yönlendirmesi, donanım algılayan tek tıkla Yerel Whisper kurulumu, CORS ayarı gerektirmeyen Ollama/Whisper keşfi, canlı model seçici, tek tıkla şablon dönüştürme, 8 dışa aktarma biçimi ve işlem sonrası otomatik ses temizleme (diskte 0 B kalır) sunan %100 ücretsiz MIT masaüstü toplantı stüdyosu.</strong>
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

- **Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme:** Windows, macOS ve Linux'taki yerel Obsidian vault klasörlerinizi (`obsidian.json`) otomatik algılar; temiz YAML frontmatter, Obsidian vurgu kutuları (`> [!abstract]`, `> [!todo]`, `> [!success]`) ve tıklanabilir `- [ ]` görevleriyle doğrudan `.md` dosyası yazar — geçici WAV parçaları not kaydedildiği anda otomatik silinir (`0 B` kalır).
- **Donanım algılayan tek tıkla Yerel Whisper kurulumu ve CORS'suz keşif:** İstediğiniz konuşma tanıma motorunu (Yerel Whisper, ElevenLabs Scribe, Deepgram Nova-3, AssemblyAI Universal, Mistral Voxtral, Fireworks Whisper, Groq, OpenAI, Gemini, Together, Azure) **21 hazır sağlayıcı** arasından dilediğiniz LLM ile eşleştirin. Ayarlar ekranı işlemcinizi, belleğinizi (RAM) ve NVIDIA/Apple GPU donanımınızı tarar, en uygun Whisper modelini önerir ve terminal komutu gerektirmeden tek tıkla indirip başlatır. Yerel Ollama, Windows'ta `OLLAMA_ORIGINS=*` ayarı olmadan çalışır. Akıl yürütme modellerinin `<think>` etiketleri çıktıdan temizlenir.
- **9 not analiz şablonu + 9 tek tık dönüştürme + 8 dışa aktarma:** **9 yerleşik analiz şablonundan** (`Genel`, `Detaylı Not`, `Ana noktalar`, `Standup`, `Planlama`, `Retrospektif`, `1:1`, `Müşteri`, `Teknik İnceleme`) birini seçin veya kendi şablonunuzu ekleyin. Bitmiş notu **9 tek tık dönüştürmeyle** (`Slack / Teams` mrkdwn, `Jira / Linear`, `Takip E-postası`, `Yönetici Özeti`, `Önemli Noktalar`, `Detaylı Analiz`, `Müşteri Özeti`, `İngilizceye Çevir`, `Türkçeye Çevir`) hedef biçime alın. Çıktı doğrudan işin kendisiyle başlar. Temizleyici, **İngilizceye Çevir** ve **Türkçeye Çevir** dahil her dönüştürmede sohbet havasındaki giriş ve kapanış cümlelerini alır; notun Markdown yapısına dokunmaz. **8 biçimde** dışa aktarın.
- **%100 ücretsiz MIT, tam EN / TR masaüstü arayüzü:** Tüm toplantılardaki görevleri toplayan **Görevler Merkezi**, **9 formatta ses dosyası içe aktarma**, **yarım kalan kayıt kurtarma** ve anlık İngilizce/Türkçe arayüz geçişi içerir — Pro ödeme duvarı veya toplantıya katılan bot yoktur.

---

## MeetBrief Diğer Araçlarla Nasıl Karşılaştırılır?

| Özellik | **MeetBrief** | **Granola** | **Meetily** | **Hyprnote / Anarlog** |
| :--- | :---: | :---: | :---: | :---: |
| **Lisans ve Ücret** | **%100 Ücretsiz MIT (Pro duvarı yok)** | Kapalı kaynak ($18/ay+) | Açık kaynak + ücretli Pro | Açık kaynak (AGPL/Pro) |
| **Toplantı Botu Yok** | ✅ Yerel masaüstü | ✅ Yerel masaüstü | ✅ Yerel masaüstü | ✅ Yerel masaüstü |
| **Obsidian Vault Otomatik Algılama ve Tek Tıkla Eşitleme** | ✅ `obsidian.json` algılar + YAML + callout | ❌ Kapalı bulut | ❌ Yalnızca manuel kopya | ⚠️ Uygulama içi depolama |
| **Bağımsız Ayrık Chat/STT (21 Sağlayıcı) + Tek Tıkla Yerel Whisper** | ✅ Her STT + her LLM + donanım algılayan kurulum | ❌ Yönetilen bulut | ⚠️ Sabit yerel Whisper + LLM | ⚠️ Sınırlı seçenek |
| **Diskte 0 B Geçici Ses** | ✅ Kayıtta otomatik silinir | ❌ Bulut işleme | ❌ Ses kaydını tutar | ⚠️ Yapılandırılabilir |
| **Görevler Merkezi + 9 Format İçe Aktarma + Kayıt Kurtarma** | ✅ Tümü yerleşik | ❌ İçe aktarma / yerel merkez yok | ❌ Temel not listesi | ⚠️ Kısmi |
| **9 Tek Tık Dönüştürme ve 8 Dışa Aktarma (Jira / Linear ve SRT dahil)** | ✅ 9 dönüştürme + 8 dışa aktarma | ⚠️ Yalnızca şablon | ❌ Temel dışa aktarma | ⚠️ Sınırlı dışa aktarma |
| **Tam EN / TR Masaüstü Arayüzü** | ✅ Anlık EN / TR geçişi | ❌ Yalnızca İngilizce | ❌ Yalnızca İngilizce | ❌ Yalnızca İngilizce |
| **Platformlar** | Windows, macOS (ARM64 + Intel), Linux | macOS, Windows | macOS, Windows | macOS (öncelikli) |

---

## Gizlilik ve Güvenlik

MeetBrief, toplantı kayıtlarını başka bir buluta yüklemeden veya diskte büyük ses dosyaları biriktirmeden çalışacak şekilde tasarlandı.

- **Geçici ses dosyaları otomatik silinir:** Kayıt sırasında oluşan ses parçaları yalnızca işlem bitene kadar `~/.meetbrief/recordings/` altında tutulur. Markdown not kaydedildiği anda (veya kayıt iptal edildiğinde) bu parçalar ve oturum klasörü cihazdan silinir (`0 B` kalır).
- **Dışarıdan eklenen dosyalara dokunulmaz:** Sürükleyip bıraktığınız veya dosya seçiciyle eklediğiniz kendi ses dosyalarınız olduğu yerde kalır.
- **Sunucu, hesap veya izleme yok:** MeetBrief'e ait bir arka plan servisi yoktur. Notlar düz Markdown olarak `~/.meetbrief/notes/` klasöründe durur.
- **Kendi API anahtarınız (BYOK):** Kendi bulut API anahtarlarınızı doğrudan kullanın; istekler yalnızca seçtiğiniz sağlayıcıya gider.
- **%100 çevrimdışı kullanım (tek tıkla kurulum):** Ayarlar'daki **Donanım Algılayan Tek Tıkla Yerel Whisper Kurulumu** işlemcinizi, RAM'inizi ve NVIDIA/Apple GPU'nuzu tarar, cihazınız için en uygun Whisper modelini seçer, terminal komutu gerekmeden indirip başlatır ve MeetBrief'e otomatik bağlar. Ollama, LM Studio, llama.cpp veya Jan ile eşleştirerek ses ve metni cihaz dışına hiç çıkarmadan kullanabilirsiniz.
- **Kayıt onayı:** Ses kaydı kuralları ülkeye ve mevzuata göre değişir (KVKK, GDPR ve yerel onay yasaları). Kayda başlamadan önce katılımcıları bilgilendirin ve gerekli onayı alın.

---

## Özellikler

### Kayıt
- **Çift kanallı ses yakalama:** **Windows** üzerinde yerel sistem sesi (WASAPI loopback) + mikrofon kaydı kutudan çıktığı gibi çalışır (veya sadece mikrofon modu). **macOS** ve **Linux** üzerinde doğrudan mikrofon kaydı yapılır; sistem sesini birlikte yakalamak için sanal bir ses yönlendirme cihazı (macOS'ta **BlackHole**, Linux'ta **PipeWire / PulseAudio monitor**) kullanılabilir.
- **Duraklatma, devam etme ve canlı seviye ölçer:** Kayıt sırasında sistem ve mikrofon seviyelerini takip edin, kısayolla mikrofonu kapatın.
- **Canlı yer imi:** Görüşme sürerken `Önemli`, `Karar`, `Görev` veya `Soru` etiketiyle zaman damgalı not düşün (`Ctrl/Cmd+Shift+B`).
- **Ses dosyası ekleme:** Elinizdeki `wav`, `mp3`, `m4a`, `ogg`, `webm`, `flac`, `aac`, `mp4` ve `opus` dosyalarını seçerek veya sürükleyip bırakarak metne çevirin.
- **Yarım kalan kayıt kurtarma:** Uygulama beklenmedik şekilde kapanırsa yarım kalan kayıt klasörlerini açılışta gösterir, devam ettirmenizi veya silmenizi sağlar.

### Notlar, Obsidian Eşitleme, 9 Şablon, 9 Dönüştürme ve 8 Dışa Aktarma
- **Doğrudan Obsidian Vault otomatik algılama ve tek tıkla eşitleme:** Windows, macOS ve Linux üzerindeki yerel Obsidian vault klasörlerini `obsidian.json` dosyasından otomatik bulur; temiz YAML frontmatter, Obsidian vurgu kutuları (`> [!abstract]`, `> [!todo]`, `> [!success]`) ve tıklanabilir `- [ ]` kutucuklarıyla doğrudan `.md` olarak eşitler.
- **9 yerleşik toplantı analiz şablonu + özel şablonlar:** `Genel`, `Detaylı Not`, `Ana noktalar`, `Standup`, `Planlama`, `Retrospektif`, `1:1`, `Müşteri` ve `Teknik İnceleme` ile notun derinliğini ayarlayın veya kendi şablonunuzu ekleyin.
- **Markdown okuyucu:** GFM tabloları, vurgu kutuları, doğrudan diske kaydedilen görev kutucukları, kopyala düğmeli kod blokları ve konuşmacıya göre ayrılmış (`Ben` / `Karşı taraf` veya `You` / `Other`) transkript.
- **Yan yana görünüm:** Sol tarafta notu okurken sağ tarafta transkripti veya yapay zeka panelini açık tutun.
- **9 tek tık dönüştürme ve notla sohbet:** Toplantıyla ilgili soru sorun veya notu tek tıkla **Slack / Teams** (`*kalın*` mrkdwn ve `☐` görevler), **Jira / Linear** (her iş için ayrı Markdown kart), **Takip E-postası** (konu satırlı düz metin), **Yönetici Özeti**, **Önemli Noktalar**, **Detaylı Analiz**, **Müşteri Özeti**, **İngilizceye Çevir** ya da **Türkçeye Çevir** biçimine alın. Çıktı işin kendisiyle başlar. Temizleyici, **İngilizceye Çevir** ve **Türkçeye Çevir** dahil her dönüştürmede sohbet havasındaki giriş ve kapanış cümlelerini alır; notun Markdown yapısına dokunmaz. Sonuç Slack'e, Jira'ya veya e-postaya doğrudan yapışır.
- **Tüm görevler tek ekranda (`Görevler`):** Farklı toplantı notlarındaki görevleri filtreleyin, arayın, işaretleyin ve kopyalayın.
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

Bu kaynak ağacı **v0.4.0**. En güncel yayımlanmış kurulum paketlerini [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases) sayfasından indirin — **Apple Silicon (`aarch64.dmg`)**, **Intel (`x64.dmg`)**, **Windows (`.exe` / `.msi`)** ve **Linux (`.AppImage` / `.deb` / `.rpm`)** — veya kaynaktan derleyin. Şu an yayımlanmış en yeni sürüm **v0.2.2**; Apple Silicon, Intel Mac, Windows ve Linux paketleri o sürümde de var:

```bash
git clone https://github.com/metsanchez/MeetBrief.git
cd MeetBrief
npm install
```

Geliştirme modunda başlatın:

```bash
npm run tauri dev
```

Kurulum paketi oluşturun (imzasız v0.4.0):

```bash
npm run tauri build
```

Paketler `src-tauri/target/release/bundle/` altında oluşur.

### İlk Açılış Notu (İmzasız Beta)

Yayımlanmış beta paketleri ve yerelde derlenen v0.4.0 paketleri imzasız olduğu için ilk açılışta işletim sistemi güvenlik uyarısı gösterebilir:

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

MeetBrief **21 hazır sağlayıcı** içerir ve **model bağımsızdır**: Ayarlar ekranı seçtiğiniz her sağlayıcıdan güncel model listesini çeker, siz de hesabınızda veya cihazınızda duran listeden seçersiniz. Yerel sağlayıcılarda model alanı, liste gelene kadar boş durur. **Ayarlar -> Yapay Zeka (API)** ekranından **Donanım Algılayan Tek Tıkla Yerel Whisper Kurulumu**nu (CPU, RAM ve NVIDIA/Apple GPU tarar, en uygun modeli önerir, terminal komutu gerekmeden kurup başlatır) kullanabilir ve yerel Rust loopback köprüsüyle çalışan yerel sunucuları (`Ollama`, `LM Studio`, `llama.cpp`, `Jan`, `Yerel Whisper`) Windows'ta `OLLAMA_ORIGINS=*` ayarı gerekmeden tarayabilirsiniz.

### Bulut Sağlayıcıları

| Sağlayıcı | Not Üretimi | Transkripsiyon | Modeller |
| :--- | :---: | :---: | :--- |
| **OpenAI** | ✅ | ✅ | Hesaptaki herhangi bir model (otomatik çekilir) |
| **Anthropic** | ✅ | — | Hesaptaki herhangi bir Claude modeli (otomatik çekilir) |
| **Google Gemini** | ✅ | ✅ | Hesaptaki herhangi bir Gemini modeli (otomatik çekilir) |
| **OpenRouter** | ✅ | ✅* | OpenRouter hesabınızdaki herhangi bir model (otomatik çekilir) |
| **Groq** | ✅ | ✅ | Hesaptaki herhangi bir sohbet ve Whisper modeli (otomatik çekilir) |
| **DeepSeek** | ✅ | — | Hesaptaki herhangi bir model (otomatik çekilir, `<think>` temizlenir) |
| **ElevenLabs** | — | ✅ | Scribe v2/v1 (canlı çekilir) |
| **Deepgram** | — | ✅ | Nova-3 / hesaptaki herhangi bir model (canlı çekilir) |
| **AssemblyAI** | — | ✅ | Universal / asenkron STT (canlı çekilir) |
| **Fireworks AI** | ✅ | ✅ | Hesaptaki herhangi bir LLM ve Whisper v3 Turbo modeli (canlı çekilir) |
| **Mistral AI** | ✅ | ✅ | Hesaptaki herhangi bir sohbet ve Voxtral STT modeli (canlı çekilir) |
| **Together AI** | ✅ | ✅ | Hesaptaki herhangi bir sohbet ve Whisper modeli (otomatik çekilir) |
| **xAI (Grok)** | ✅ | — | Hesaptaki herhangi bir Grok modeli (otomatik çekilir) |
| **Azure OpenAI** | ✅ | ✅ | Herhangi bir deployment adresi ve `api-version` |
| **Custom (OpenAI-uyumlu)** | ✅ | ✅ | Herhangi bir `/v1` adresi veya şirket içi proxy |

<sub>* OpenRouter'da ses transkripsiyonu seçilen modele göre değişir. Bunun için ayrı transkripsiyon sağlayıcısından Groq, OpenAI veya Yerel Whisper seçilmesi daha sağlıklıdır.</sub>

### Yerel / Çevrimdışı Sağlayıcılar (API anahtarı gerekmez)

| Sunucu | Varsayılan Adres | Not Üretimi | Transkripsiyon | Modeller |
| :--- | :--- | :---: | :---: | :--- |
| **Ollama** | `http://localhost:11434/v1` | ✅ | — | Kurulu herhangi bir model (canlı listeden algılanır) |
| **LM Studio** | `http://localhost:1234/v1` | ✅ | — | Yüklü herhangi bir yerel model (otomatik algılanır) |
| **llama.cpp Server** | `http://localhost:9931/v1` | ✅ | — | Yüklü herhangi bir GGUF model (otomatik algılanır) |
| **Jan Local AI** | `http://localhost:1337/v1` | ✅ | — | Kurulu herhangi bir yerel model (otomatik algılanır) |
| **Yerel Whisper / Speaches** | `http://localhost:8000/v1` | — | ✅ | Herhangi bir Whisper modeli (otomatik algılanır) |

**Sık kullanılan kombinasyonlar:**
- **%100 çevrimdışı:** Notlar için `Ollama` (kurulu herhangi bir LLM) + transkripsiyon için `Yerel Whisper` (herhangi bir Whisper modeli)
- **Hızlı bulut:** Notlar için `OpenRouter` (herhangi bir LLM) + transkripsiyon için `Groq` (Whisper)
- **İş / kurumsal:** Notlar için `Anthropic` + transkripsiyon için `OpenAI` veya `Azure OpenAI`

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
    C --> D["Chat İstemcisi (21 Bulut / Yerel LLM)"]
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
