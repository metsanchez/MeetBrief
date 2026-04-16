# ZoomInOut

Zoom toplantıları sırasında sistem sesini yakalayıp, toplantı sonrası otomatik olarak yapılandırılmış Türkçe toplantı notları üreten macOS masaüstü uygulaması.

## Özellikler

- **Ses Kaydı** — Sistem sesi (loopback) ve mikrofon ayrı ayrı kaydedilir
- **Transkripsiyon** — gpt-4o-transcribe ile ses → metin dönüşümü
- **AI Not Üretimi** — Claude Sonnet 4.6 ile yapılandırılmış toplantı notları
- **Toplantı Şablonları** — Standup, retro, 1:1, planlama gibi farklı toplantı tipleri
- **Canlı Transkripsiyon** — Kayıt sırasında arka planda gerçek zamanlı transkripsiyon
- **Obsidian Entegrasyonu** — Notları Obsidian vault'una otomatik kopyalama
- **System Tray** — macOS tray'den hızlı kontrol (kayıt, mikrofon, zamanlayıcı)
- **Klavye Kısayolları** — `Cmd+Shift+R` (kayıt başlat/durdur), `Cmd+Shift+M` (mikrofon)
- **Zoom Tespiti** — Zoom'un çalışıp çalışmadığını otomatik algılama

## Teknoloji Stack

| Katman | Teknoloji |
|--------|-----------|
| Desktop Framework | Tauri v2 |
| Frontend | React 19 + TypeScript 5.8 + Vite 7 |
| Ses Yakalama | cpal + hound (Rust) |
| Transkripsiyon | gpt-4o-transcribe (Trendyol ML Platform) |
| Not Üretimi | Claude Sonnet 4.6 (Trendyol ML Platform) |
| Saklama | Lokal Markdown + Obsidian |
| Test | Vitest 3 + Testing Library |

## Gereksinimler

- Node.js 18+
- Rust toolchain (rustup)
- macOS için Xcode Command Line Tools
- Tauri v2 sistem bağımlılıkları

## Kurulum

```bash
# Bağımlılıkları yükle
npm install

# Geliştirme modunda çalıştır
npm run tauri dev

# Production build
npm run tauri build
```

## Yapılandırma

Uygulama ilk açılışta ayarlar ekranından yapılandırılmalıdır:

- **API Key** — Trendyol ML Platform Bearer token
- **API Base URL** — ML Platform gateway adresi
- **Ses Modu** — Loopback (sistem sesi) veya sadece mikrofon
- **Obsidian Vault** — Opsiyonel Obsidian vault klasörü

Ayarlar `~/.zoomnotetaker/config.json` dosyasında saklanır.

## Veri Akışı

```
Ses Yakalama (Rust/cpal)
    → WAV chunk'ları (~5 dk)
        → gpt-4o-transcribe (transkripsiyon)
            → Claude Sonnet 4.6 (yapılandırılmış not)
                → Markdown dosya + Obsidian export
```
