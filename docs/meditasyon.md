# Meditasyon türleri (29.11.2026)

Araştırma özeti (kaynaklar proje dokümanında `ses-tasarim-raporu.md` ve sohbet kaydında):

- YouTube'da en çok izlenen meditasyon müziği tarzları: flüt (Hint/yerli flütü + zemin),
  432 Hz ve 528 Hz gibi "frekans" müzikleri, binaural beats, Tibet çanakları / ses banyosu,
  piyano ve doğa sesli ambient, OM/ilahi.
- Kanıt: çanak ve yavaş ambient müzik için gevşeme bulguları var ama çalışmalar küçük; 432/528 Hz
  için özel bir etkiyi gösteren güçlü kanıt yok (etki büyük ölçüde beklenti ve daha pes ses).
  Bu yüzden başlık ve açıklamalarda sağlık iddiası (şifa, DNA onarımı vb.) kullanılmaz.
- Binaural beats eklenmedi: kulaklık şart, 8 saatlik uyku videosuna uygun değil ve mastering'deki
  stereo daraltma etkiyi bozar.

| Tür (id) | Ses | Nasıl üretilir |
|---|---|---|
| Singing Bowls (`singing_bowls`) | 10–17 sn'de bir çanak vuruşu, uzun sönüm, çok hafif alt zemin | Toplamalı sentez (`src/lib/bowls.ts`): 3 kısmi ses, akortsuz çiftler (yavaş dalgalanma), yumuşak atak; temel ses 130–330 Hz |
| 432 Hz (`healing_432`) | Çok yavaş değişen sıcak pad akorları + hafif koro | Besteci 440 Hz'de yazar, sonra La = 432 Hz'e kaydırılır (`STYLE_TUNING`) |
| 528 Hz (`healing_528`) | Aynı doku, tonik Do | Do5 = 528 Hz olacak şekilde kaydırılır |
| Meditation Flute (`med_flute`) | Kök + beşli zemin üzerinde 3–5 notalık pentatonik flüt cümleleri, aralarda uzun sessizlik | Besteci; pan flüt, B3–E5 arası |
| Meditation (`meditation`) | Sakin ambient pad (önceden vardı) | FFmpeg sentez |

Hepsi: vuruş ve perküsyon yok, en tiz nota E5, önerilen süre 8 saat, ekran 20 dk sonra kararır,
ses rahatlık sınıfı "uyku".
