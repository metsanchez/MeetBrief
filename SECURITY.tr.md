# Güvenlik Politikası

🌐 [English](./SECURITY.md) · **Türkçe**

## Desteklenen Sürümler

| Sürüm | Destek |
| :--- | :--- |
| 0.3.x | Aktif (açık beta) |
| 0.2.x | Önceki açık beta |
| < 0.2.0 | Desteklenmiyor |

## Güvenlik Açığı Bildirimi

Lütfen güvenlik sorunlarını **genel GitHub issue** olarak açmayın.

Tercih edilen yollar:

1. GitHub deposundaki Security sekmesinden **Private vulnerability advisory** oluşturun, veya
2. Bakımcıya depo sahibinin profili üzerinden özel olarak ulaşın.

Bildirimde mümkünse şunları ekleyin:

- Etkilenen sürüm veya commit özeti
- Adım adım yeniden üretim yönergeleri (zararsız PoC)
- Etki değerlendirmesi (yerel veri erişimi, anahtar sızıntısı, komut çalıştırma vb.)

## Uygulama Güvenlik Modeli

MeetBrief, kendi arka plan sunucusu, hesabı veya telemetrisi olmayan yerel odaklı bir masaüstü istemcisidir:

- **Geçici ses dosyaları otomatik silinir:** Kayıt sırasında oluşan ses parçaları yalnızca işlem sürerken `~/.meetbrief/recordings/` altında tutulur; Markdown not kaydedildiği anda (veya kayıt iptal edildiğinde) otomatik silinir. Dışarıdan içe aktarılan ses dosyalarına dokunulmaz.
- **Yerel düz notlar:** Toplantı notları ve transkriptler yerel `~/.meetbrief/notes/` klasöründe saklanır.
- **Kendi API anahtarınız (BYOK) veya %100 çevrimdışı:** İstekler yalnızca sizin yapılandırdığınız bulut sağlayıcısına veya yerel sunucuya (`Ollama`, `LM Studio`, `llama.cpp`, `Jan`, `Yerel Whisper`) gönderilir.
- **Yalnızca loopback yerel HTTP köprüsü:** Tauri yerel AI keşif ve HTTP köprü komutları yalnızca `http://` loopback adreslerine (`localhost`, `127.0.0.1`, `[::1]`) izin verir.

API anahtarlarını, toplantı kayıtlarını veya kişisel `config.json` dosyasını asla pull request, issue ya da log kayıtlarına eklemeyin.
