import type { CapacitorConfig } from '@capacitor/cli'

const isPremium = process.env.VITE_EDITION === 'premium'

const config: CapacitorConfig = {
  appId: isPremium ? 'com.mugen.premium' : 'com.mugen.timetable',
  appName: isPremium ? 'Mugen' : 'MUGEN',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
}

export default config
