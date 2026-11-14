# Katkıda Bulunma

ZoomInOut’a katkı için teşekkürler. Bu belge, geliştirme ortamı ve pull request sürecini özetler.

## Geliştirme ortamı

### Gereksinimler

- Node.js 20+
- Rust (stable) + platforma uygun C toolchain
- [Tauri 2 önkoşulları](https://v2.tauri.app/start/prerequisites/)
  - **Windows:** Visual Studio Build Tools (C++), WebView2
  - **macOS:** Xcode Command Line Tools

### Kurulum

```bash
git clone https://github.com/metsanchez/zoominout.git
cd zoominout
npm install
```

Yerel yapılandırma için `config.example.json` dosyasını kendi `~/.zoomnotetaker/config.json` dosyanıza kopyalayın ve API anahtarınızı ekleyin. Anahtarları asla commit etmeyin.

### Çalıştırma

```bash
npm run tauri dev
```

### Test

```bash
npx vitest run
```

## Dal ve PR

1. `main` üzerinden özellik dalı açın (`feat/…`, `fix/…`, `docs/…`).
2. Değişiklikleri odaklı tutun; alakasız refaktörleri ayrı PR’lara ayırın.
3. UI veya API davranışı değişiyorsa kısa bir test veya manuel doğrulama notu ekleyin.
4. PR açıklamasında **ne** değiştiğini ve **neden**ini yazın.
5. `CODE_OF_CONDUCT.md` kurallarına uyun.

## Kod stili

- TypeScript / React: mevcut proje kalıplarını izleyin.
- Rust: `cargo fmt` / `cargo clippy` ile hizalı kalın (CI Faz 2’de sıkılaşacak).
- Türkçe kullanıcı metinlerinde UTF-8 kullanın; karakterleri ASCII’ye düşürmeyin.

## Güvenlik

Güvenlik açığı bildirimleri için `SECURITY.md` dosyasına bakın. Genel issue’larda exploit veya ham anahtar paylaşmayın.
