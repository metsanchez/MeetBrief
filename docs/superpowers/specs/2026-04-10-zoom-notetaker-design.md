# Zoom Notetaker — Tasarım Dokümanı

**Tarih:** 2026-04-10
**Durum:** Onaylandı
**Yaklaşım:** Modüler Mimari (Fazlı geliştirme)

## Amaç

Zoom toplantıları sırasında sistem sesini sessizce yakalayıp, toplantı sonrası otomatik olarak yapılandırılmış ve düzenli notlar üreten bir desktop uygulama.

## Gereksinimler

- **Platform:** Desktop uygulama (Tauri + React/TypeScript)
- **Çalışma modları:** Hem gerçek zamanlı hem kayıt sonrası (MVP'de sadece kayıt sonrası)
- **Ses yakalama:** Sistem sesi loopback — Zoom'dan bağımsız, bildirim yok
- **Transkripsiyon:** gpt-4o-transcribe (Trendyol ML Platform proxy)
- **Not yapılandırma:** Claude 4.6 Sonnet (Trendyol ML Platform proxy)
- **Dil:** Türkçe
- **Saklama:** Lokal Markdown dosyaları
- **Export:** Opsiyonel Obsidian vault entegrasyonu
- **Hedef kullanıcı:** Önce kişisel MVP, sonra takıma açılabilir

## Mimari

### Genel Bakış

Uygulama 4 bağımsız modülden oluşur. Her modül kendi interface'i arkasında çalışır ve takas edilebilir.

```
┌─────────────────────────────────────────────────────┐
│                    Tauri Desktop App                 │
│                   (React + TypeScript)               │
├──────────┬──────────┬──────────────┬────────────────┤
│  Ses     │ Transkrip│  AI İşleme   │  Saklama &     │
│  Yakalama│  siyon   │  Modülü      │  Export        │
│  Modülü  │  Modülü  │              │  Modülü        │
│          │          │              │                │
│  Rust    │ gpt-4o-  │ Claude 4.6   │ Lokal MD +     │
│  (cpal)  │ transcr. │ (Trendyol    │ Obsidian       │
│          │ (Trendy.)│  ML Proxy)   │ Vault          │
└──────────┴──────────┴──────────────┴────────────────┘
```

**Veri akışı:**
1. Ses Yakalama → WAV chunk'ları diske yazar
2. Transkripsiyon → Chunk'ları gpt-4o-transcribe'a gönderir, metin döner
3. AI İşleme → Transkripti Claude'a gönderir, yapılandırılmış not JSON döner
4. Saklama → JSON → Markdown'a dönüştürülür, dosya sistemine yazılır

### API Gateway

Her iki model de aynı Trendyol ML Platform gateway'inden geçer:

- **Base URL:** `https://mlplatform.gcp.trendyol.com/piper/genai/chat/completions`
- **Auth:** Bearer token
- **Transkripsiyon modeli:** `openai/gpt-4o-transcribe`
- **Not yapılandırma modeli:** `anthropic/claude-sonnet-4-6`

## Modül Detayları

### 1. Ses Yakalama Modülü (Rust)

**Teknoloji:** `cpal` crate — cross-platform ses yakalama (macOS CoreAudio, Windows WASAPI)

**Çalışma şekli:**
- Sistem audio output'unu loopback olarak dinler
- PCM verisi buffer'a yazılır
- Her 5 dakikada bir WAV chunk olarak diske kaydedilir
- Kullanıcı "Kayıt Bitir" dediğinde son chunk kaydedilir ve transkripsiyon tetiklenir

**Chunk stratejisi:**
- 5 dakikalık chunk'lar — gpt-4o-transcribe'ın input limitine uygun ve bellek dostu
- Format: WAV (sıkıştırmasız, maksimum kalite)
- Geçici dosya konumu: `~/.zoomnotetaker/recordings/<tarih>_<toplanti-adi>/`

**MVP kapsamı:** Sadece "Başla/Bitir" butonu ile kayıt sonrası işleme. Gerçek zamanlı streaming Faz 2'de.

### 2. Transkripsiyon Modülü

**Akış:**
1. Ses chunk'ları sırayla gpt-4o-transcribe'a gönderilir
2. Her chunk'ın yanıtı (metin + zaman damgaları) biriktirilir
3. Tüm chunk'lar işlenince tam transkript oluşturulur

**Hata yönetimi:**
- API timeout → retry (3 deneme, exponential backoff)
- Başarısız chunk'lar diske kaydedilir, tekrar denenebilir
- Kısmi başarı desteklenir (bazı chunk'lar başarısızsa geri kalanıyla devam edilir)

**Ses gönderim formatı:** gpt-4o-transcribe Trendyol proxy üzerinden chat/completions endpoint'i ile sunuluyor. Ses verisinin bu endpoint'e nasıl gönderileceği (base64-encoded audio content, multipart form, veya ayrı bir audio endpoint) implementasyon sırasında proxy dokümantasyonundan doğrulanmalı. Gerekirse farklı gönderim formatlarına adapter yazılır.

**Interface:** Soyutlanmış — ileride gpt-4o-transcribe yerine Whisper.cpp veya başka bir servis kolayca takılabilir.

### 3. AI İşleme Modülü (Claude)

**Girdi:** Tam transkript metni
**Çıktı:** Yapılandırılmış not JSON'ı

**JSON çıktı şeması:**
```json
{
  "meeting_title": "Sprint Planning - 10 Nisan",
  "date": "2026-04-10",
  "duration": "45 dk",
  "participants": ["Konuşmacı 1", "Konuşmacı 2"],
  "summary": "Toplantının 2-3 cümlelik özeti",
  "topics": [
    {
      "title": "Konu başlığı",
      "timestamp": "05:20",
      "discussion": "Konu hakkında tartışılan noktalar",
      "decisions": ["Alınan kararlar"],
      "action_items": [
        { "task": "Yapılacak iş", "assignee": "Kim", "deadline": "Ne zaman" }
      ]
    }
  ],
  "key_decisions": ["Toplantı genelindeki önemli kararlar"],
  "open_questions": ["Cevaplanmamış sorular"],
  "next_steps": ["Sonraki adımlar"]
}
```

**Prompt stratejisi:**
- Sistem prompt'u Türkçe not üretimi için optimize edilir
- MVP'de tek genel toplantı şablonu kullanılır
- Uzun toplantılarda (transkript context window'u aşarsa): önce her chunk'ı özetle, sonra özetleri birleştir

### 4. Saklama & Export Modülü

**Dosya sistemi yapısı:**
```
~/.zoomnotetaker/
├── config.json              # API key, Obsidian vault path, ayarlar
├── recordings/              # Geçici ses dosyaları
│   └── 2026-04-10_sprint-planning/
│       ├── chunk-001.wav
│       └── chunk-002.wav
└── notes/                   # Üretilen Markdown notlar
    └── 2026-04-10_sprint-planning.md
```

**Markdown çıktı formatı:**
```markdown
# Sprint Planning - 10 Nisan 2026
> Süre: 45 dk | Katılımcılar: Ali, Ayşe, Mehmet

## Özet
Toplantının kısa özeti buraya gelir...

## Konular

### 1. Backend API Refactoring (05:20)
Tartışma notları...
- **Karar:** REST yerine GraphQL'e geçiş yapılacak
- **Aksiyon:** @Ali — API şemasını hazırla (17 Nisan'a kadar)

### 2. Mobil Release (12:45)
Tartışma notları...

## Kararlar
- REST → GraphQL geçişi onaylandı
- Release tarihi 20 Nisan olarak belirlendi

## Açık Sorular
- Test coverage hedefi ne olmalı?

## Sonraki Adımlar
- [ ] Ali: API şeması (17 Nisan)
- [ ] Ayşe: Mobil build pipeline (15 Nisan)
```

**Obsidian entegrasyonu (opsiyonel):**
- Ayarlarda Obsidian vault klasör yolu belirtilir
- Not üretilince `.md` dosyası vault klasörüne kopyalanır
- Obsidian-uyumlu frontmatter tag'leri eklenir: `#toplantı #sprint-planning`
- Dosya adı Obsidian-friendly: `2026-04-10_sprint-planning.md`

## UI Tasarımı

Minimal ve odaklı bir arayüz. 3 ana ekran:

### Ekran 1: Ana Ekran
- Büyük "Kaydı Başlat" butonu
- Kayıt sırasında: süre göstergesi + dalga formu animasyonu + "Kaydı Bitir" butonu
- Toplantı adı giriş alanı (opsiyonel, sonra da düzenlenebilir)

### Ekran 2: İşleme Ekranı
- Toplantı bittikten sonra otomatik geçiş
- Adım adım progress göstergesi: Transkripsiyon → Not Üretimi → Kayıt
- Her adımın durumu: bekleniyor / işleniyor / tamamlandı / hata

### Ekran 3: Notlar Listesi
- Geçmiş toplantı notları kronolojik liste
- Basit arama (başlık, tarih)
- Tıklayınca Markdown önizleme
- "Obsidian'a Gönder" butonu (ayarlarda vault yolu tanımlıysa)

## Fazlar

### Faz 1 — MVP
- Kayıt başla/bitir
- Kayıt sonrası transkripsiyon + not üretimi
- Lokal Markdown kayıt
- Temel UI (3 ekran)
- Ayarlar: API key, kayıt dizini

### Faz 2 — Gerçek Zamanlı
- Toplantı sırasında canlı transkript görüntüleme
- Ses chunk'ları streaming olarak işlenir
- Canlı not güncellemesi

### Faz 3 — Genişletme
- Obsidian vault entegrasyonu
- Toplantı tipi şablonları (standup, retrospektif, planlama)
- Takım dağıtımı için kurulum kolaylığı
- Ses kaydını silme/saklama tercihi

## Teknoloji Stack'i

| Katman | Teknoloji |
|---|---|
| Desktop framework | Tauri v2 |
| Frontend | React + TypeScript |
| Backend (native) | Rust |
| Ses yakalama | cpal crate |
| Transkripsiyon | gpt-4o-transcribe (Trendyol ML Platform) |
| Not yapılandırma | Claude 4.6 Sonnet (Trendyol ML Platform) |
| Saklama | Dosya sistemi (Markdown) |
| Build/paketleme | Tauri bundler |
