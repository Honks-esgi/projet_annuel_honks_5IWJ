# Application mobile Honks (Expo)

```bash
cp apps/mobile/.env.example apps/mobile/.env   # mettre l'IP du PC : EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
npm run dev:mobile                             # depuis la racine, puis scanner le QR code avec Expo Go
```

Dans le terminal Expo : `a` ouvre un émulateur Android, `w` ouvre la version navigateur.

## Organisation

- `app/` : les routes (expo-router). `(auth)` regroupe la connexion et l'inscription, `(app)` les écrans connectés.
- `src/screens/` : les écrans.
- `src/components/` : les composants réutilisables.
- `src/lib/api.ts` : le client HTTP (jeton, renouvellement automatique).
- `src/store/auth.ts` : la session, stockée dans SecureStore.

## Commandes

`npm run lint`, `npm run typecheck`, `npm test` (dans `apps/mobile`).

Les APK se construisent avec EAS (`eas.json`), par exemple :
`npx eas build -p android --profile preview`.
