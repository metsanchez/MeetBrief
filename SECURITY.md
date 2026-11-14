# Güvenlik Politikası

## Desteklenen sürümler

| Sürüm | Destek |
| ----- | ------ |
| 0.1.x | Aktif (public beta) |

## Güvenlik açığı bildirimi

Lütfen güvenlik sorunlarını **genel GitHub issue** olarak açmayın.

Tercih edilen yol:

1. GitHub’da bu repo için **Private vulnerability advisory** oluşturun, veya
2. Bakımcıya özel bir kanal üzerinden bildirin (repo sahibi profili / güvenli iletişim).

Bildirimde mümkünse şunları ekleyin:

- Etkilenen sürüm / commit
- Yeniden üretim adımları (zararsız PoC)
- Etki değerlendirmesi (yerel veri, API anahtarı sızıntısı, RCE vb.)

## Uygulama modeli (özet)

ZoomInOut masaüstü bir istemcidir:

- API anahtarları **kullanıcının kendi BYOK** anahtarlarıdır; uygulama bunları yerel `~/.zoomnotetaker/config.json` içinde saklar.
- Ses kayıtları ve notlar varsayılan olarak **yerel diskte** tutulur.
- Transkripsiyon ve not üretimi, kullanıcının yapılandırdığı OpenAI-uyumlu uç noktaya gider.

Anahtarları, kayıtları veya `config.json` dosyasını asla PR / issue / log’a eklemeyin.
