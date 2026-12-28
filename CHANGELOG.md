# Changelog

Bu proje [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) formatını ve [Semantic Versioning](https://semver.org/) yaklaşımını takip eder.

## [Unreleased]

## [0.2.0] — 2026-12-28

### Added

- Geçici ses kayıtlarının not üretimi bittikten sonra cihazdan otomatik silinmesi ve içe aktarılan dış dosyaların korunması
- 17 bulut ve yerel yapay zeka sağlayıcısı (OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Mistral, Together, xAI, Azure, Custom, Ollama, LM Studio, llama.cpp, Jan, Yerel Whisper)
- Not üretimi ve transkripsiyon için birbirinden bağımsız sağlayıcı ve model seçimi
- 16 masaüstü ve tarayıcı toplantı uygulaması algılama (Windows'ta bloklamayan Win32 API'leri)
- Canlı yer imleri, özel toplantı şablonları, notla sohbet, farklı formatlarda yeniden özetleme ve tüm notlardaki görevleri toplayan Görevler ekranı
- Studio Koyu / Editöryal Açık temalar, komut paleti (`Ctrl/Cmd+K`), yüzen mini kayıt çubuğu ve kurulum sihirbazı
- MeetBrief uygulama logosu, masaüstü/web ikonları, İngilizce/Türkçe GitHub dokümantasyonu ve GitHub Pages sitesi

### Changed

- Ayarlar ekranında API anahtarı boşken de genel tercihlerin kaydedilebilmesi ve net geri bildirim/toast sistemi
- Windows'ta arka plan komutlarının ana UI thread'ini bloklamayacak şekilde `spawn_blocking` üzerine taşınması
- GitHub Releases workflow'una Windows, macOS (Apple Silicon + Intel) ve Linux hedefleri eklendi

## [0.1.0] — 2026-04-10

### Added

- Çevrimiçi toplantılar için masaüstü not uygulaması (Tauri 2 + React)
- Sistem sesi (loopback) ve mikrofon kaydı
- OpenAI-uyumlu API üzerinden transkripsiyon ve yapılandırılmış not üretimi
- Yerel Markdown notları ve isteğe bağlı Obsidian vault kopyası
- Global kısayollar ve sistem tepsisi entegrasyonu

[Unreleased]: https://github.com/metsanchez/meetbrief/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/metsanchez/meetbrief/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/metsanchez/meetbrief/releases/tag/v0.1.0
