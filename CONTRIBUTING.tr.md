# MeetBrief'e Katkıda Bulunma

🌐 [English](./CONTRIBUTING.md) · **Türkçe**

MeetBrief'e katkınız için teşekkürler. Bu kılavuz yerel geliştirme kurulumunu, kod standartlarını, iki dilli (EN/TR) yerelleştirme kurallarını ve pull request sürecini özetler.

## Geliştirme Ortamı

### Gereksinimler

- **Node.js 20+**
- **Rust (stable)** ve platforma uygun C/C++ derleme araçları
- [Tauri v2 Gereksinimleri](https://v2.tauri.app/start/prerequisites/)
  - **Windows:** Visual Studio Build Tools (C++) veya MinGW-w64 GNU araç zinciri, WebView2
  - **macOS:** Xcode Command Line Tools
  - **Linux:** WebKitGTK 4.1 (`libwebkit2gtk-4.1-dev`), `libasound2-dev`, `libxdo-dev`

### Kurulum

```bash
git clone https://github.com/metsanchez/MeetBrief.git
cd MeetBrief
npm install
```

Geliştirme modunda başlatma:

```bash
npm run tauri dev
```

Kişisel API anahtarlarını, toplantı kayıtlarını veya `config.json` dosyalarını asla commit etmeyin.

### Testleri Çalıştırma

```bash
# TypeScript tip kontrolü ve ön yüz derlemesi
npm run build

# Arayüz, servis ve site testleri
npx vitest run

# Rust çekirdek birim testleri
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

## Dal ve Pull Request Süreci

1. `main` üzerinden açıklayıcı bir ön ekle yeni dal açın (`feat/...`, `fix/...`, `docs/...`).
2. Değişiklikleri odaklı tutun; ilgisiz düzenlemeleri ayrı PR'lara bölün.
3. Arayüz davranışı, AI sağlayıcıları, dışa aktarma veya Rust komutları değiştiğinde ilgili testleri ekleyin ya da güncelleyin.
4. PR açıklamasında **ne** değiştiğini ve **neden** yapıldığını kısaca yazın.
5. [Davranış Kuralları](./CODE_OF_CONDUCT.tr.md) belgesine uyun.

## Kod ve Yerelleştirme Standartları

- **TypeScript / React:** `src/styles/tokens.css` içindeki tasarım token'larını kullanın (modül CSS dosyalarına sabit hex renk yazmayın) ve dar/geniş pencere düzenlerini koruyun.
- **Rust:** `cargo fmt` ve `cargo clippy` ile uyumlu kalın; bloklayıcı işletim sistemi/IO çağrılarını ana arayüz thread'i dışında (`spawn_blocking`) çalıştırın.
- **Çift dilli (EN / TR) destek:** İngilizce ve Türkçe arayüz metinlerini, belgeleri ve site içeriğini uyumlu tutun. Türkçe metinlerde doğal UTF-8 kullanın ve şapkalı karakterlerden kaçının.

## Güvenlik

Güvenlik açığı bildirimleri için [SECURITY.tr.md](./SECURITY.tr.md) dosyasına bakın. Genel issue'larda exploit veya ham API anahtarı paylaşmayın.
