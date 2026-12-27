# Changelog

Bu proje [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) formatına yaklaşır ve [Semantic Versioning](https://semver.org/) kullanmayı hedefler.

## [Unreleased]

### Changed

- Proje adı `ZoomInOut` yerine `MeetBrief` olarak güncellendi (`meetbrief`, `com.metehanyanik.meetbrief`, `~/.meetbrief`; eski `~/.zoomnotetaker` yapılandırması için geriye dönük geçiş desteği eklendi)

### Added

- MIT lisans ve açık kaynak katkı / güvenlik belgeleri
- Profesyonel README (kurulum, gizlilik, BYOK)
- `config.example.json` örnek yapılandırma şablonu

## [0.1.0] — 2026-04-10

### Added

- Zoom ve çevrimiçi toplantılar için masaüstü not asistanı (Tauri 2 + React)
- Sistem sesi (loopback) ve mikrofon kaydı
- OpenAI-uyumlu API üzerinden transkripsiyon ve yapılandırılmış not üretimi
- Yerel Markdown notları ve isteğe bağlı Obsidian vault kopyası
- Global kısayollar ve tray entegrasyonu

[Unreleased]: https://github.com/metsanchez/meetbrief/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/metsanchez/meetbrief/releases/tag/v0.1.0
