# MeetBrief

Zoom ve diğer çevrimiçi toplantılar sırasında sistem sesini (ve isteğe bağlı mikrofonu) yakalayıp, toplantı sonrası yapılandırılmış Markdown notlar üreten açık kaynak bir masaüstü uygulaması.

**Lisans:** MIT · **Sürüm:** 0.1.0 (unsigned public beta) · **Stack:** Tauri 2 + React + TypeScript + Rust

## Özellikler

- Zoom’dan bağımsız sistem sesi loopback kaydı
- Canlı veya kayıt sonrası transkripsiyon (OpenAI-uyumlu uç nokta)
- Yapılandırılmış toplantı notları (özet, konular, kararlar, aksiyonlar)
- Yerel Markdown saklama; isteğe bağlı Obsidian vault kopyası
- Global kısayollar (`Ctrl/Cmd+Shift+R` kayıt, `Ctrl/Cmd+Shift+M` mikrofon)
- Tray menüsü

## Gizlilik ve BYOK

MeetBrief **kendi API anahtarınızı (Bring Your Own Key)** kullanır.

- Anahtar ve uç nokta yalnızca yerel `~/.meetbrief/config.json` dosyasında tutulur.
- Ses chunk’ları ve notlar varsayılan olarak cihazınızda kalır.
- Transkripsiyon / not üretimi için seçtiğiniz sağlayıcıya ses veya metin gönderilir; üçüncü taraf bir MeetBrief bulutuna veri gitmez.
- Örnek şablon: [`config.example.json`](./config.example.json). Gerçek anahtarları asla commit etmeyin.

Uygulama OpenAI-uyumlu `chat/completions` ve türetilmiş `audio/transcriptions` uç noktalarıyla çalışacak şekilde tasarlanmıştır. Ayarlar ekranından kendi `apiBaseUrl` ve `apiKey` değerlerinizi girin.

## Gereksinimler

| Platform | Önkoşullar |
| -------- | ---------- |
| Windows 10/11 | [Node.js 20+](https://nodejs.org/), [Rust](https://rustup.rs/), Visual Studio C++ Build Tools, WebView2 |
| macOS 12+ | Node.js 20+, Rust, Xcode Command Line Tools |

Tauri 2 ayrıntıları: [Prerequisites](https://v2.tauri.app/start/prerequisites/).

## Kurulum (geliştirme)

```bash
git clone https://github.com/metsanchez/meetbrief.git
cd meetbrief
npm install
```

Yapılandırma:

1. `config.example.json` içeriğini `~/.meetbrief/config.json` olarak kopyalayın (Windows: `%USERPROFILE%\.meetbrief\config.json`).
2. `apiKey` ve `apiBaseUrl` alanlarını kendi sağlayıcınıza göre doldurun.
3. `notesDir` / `recordingsDir` yollarını mutlak yollarla ayarlayın (veya ilk açılışta Ayarlar’dan kaydedin).

Uygulamayı çalıştırın:

```bash
npm run tauri dev
```

Üretim derlemesi (imzasız v0.1):

```bash
npm run tauri build
```

Çıktılar `src-tauri/target/release/bundle/` altında oluşur. Bu sürüm kod imzası içermez; Windows SmartScreen / macOS Gatekeeper uyarıları beklenen davranıştır.

## Kullanım (kısa)

1. Ayarlar’da API anahtarı ve uç noktayı kaydedin.
2. Toplantı başlığını girin → kaydı başlatın (veya `Ctrl/Cmd+Shift+R`).
3. Bitince uygulama chunk’ları transkribe eder ve Markdown not üretir.
4. Notlar listesinden düzenleyin; Obsidian yolu ayarlıysa kopyalayabilirsiniz.

## Geliştirme

```bash
npx vitest run
```

Katkı süreci: [`CONTRIBUTING.md`](./CONTRIBUTING.md) · Güvenlik: [`SECURITY.md`](./SECURITY.md) · Davranış: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)

## Repo kimliği

| Alan | Değer |
| ---- | ----- |
| npm package | `meetbrief` (`private: true`) |
| Tauri product | `MeetBrief` |
| Bundle ID | `com.metehanyanik.meetbrief` |
| Cargo package | `meetbrief` |

## Yol haritası (özet)

Public beta Faz 0–3 kapsamında OSS hijyeni, ürün cilası, CI ve imzasız v0.1 dağıtımı hedeflenir. Sürüm notları: [`CHANGELOG.md`](./CHANGELOG.md).
