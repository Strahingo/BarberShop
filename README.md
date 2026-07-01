# Velja Barber booking

MVP radi bez baze: Google Calendar je izvor termina.

## Lokalno

1. Instaliraj pakete:

```bash
npm install
```

2. Napravi `.env.local` po uzoru na `.env.example`.

3. Pokreni Vercel dev server:

```bash
npx vercel dev
```

## Vercel environment variables

Dodaj ove vrednosti u Vercel Project Settings > Environment Variables:

- `GOOGLE_CLIENT_EMAIL`
- `GOOGLE_PRIVATE_KEY`
- `GOOGLE_CALENDAR_ID`

Google kalendar mora biti podeljen sa `GOOGLE_CLIENT_EMAIL` service account adresom, sa dozvolom za menjanje događaja.

