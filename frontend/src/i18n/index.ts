import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import common from './locales/pl/common.json'

// Polish only for now. To add a language: add a locales/<lng>/ folder and register it here.
i18n.use(initReactI18next).init({
	lng: 'pl',
	fallbackLng: 'pl',
	defaultNS: 'common',
	resources: { pl: { common } },
	interpolation: { escapeValue: false },
})

export default i18n
