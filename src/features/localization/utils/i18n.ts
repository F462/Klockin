import dayjs from 'dayjs';
import i18n, {InitOptions} from 'i18next';
import {initReactI18next} from 'react-i18next';
import {findBestLanguageTag} from 'react-native-localize';

import ca from '../resources/ca.json';
import cs from '../resources/cs.json';
import da from '../resources/da.json';
import de from '../resources/de.json';
import el from '../resources/el.json';
import en from '../resources/en.json';
import es from '../resources/es.json';
import fi from '../resources/fi.json';
import fr from '../resources/fr.json';
import hr from '../resources/hr.json';
import hu from '../resources/hu.json';
import id from '../resources/id.json';
import it from '../resources/it.json';
import ja from '../resources/ja.json';
import nl from '../resources/nl.json';
import pl from '../resources/pl.json';
import pt from '../resources/pt.json';
import ro from '../resources/ro.json';
import ru from '../resources/ru.json';
import sv from '../resources/sv.json';
import th from '../resources/th.json';
import tr from '../resources/tr.json';
import uk from '../resources/uk.json';
import vi from '../resources/vi.json';
import zh from '../resources/zh.json';

const resources = {
	ca: {translation: ca},
	cs: {translation: cs},
	da: {translation: da},
	de: {translation: de},
	el: {translation: el},
	en: {translation: en},
	es: {translation: es},
	fi: {translation: fi},
	fr: {translation: fr},
	hr: {translation: hr},
	hu: {translation: hu},
	id: {translation: id},
	it: {translation: it},
	ja: {translation: ja},
	nl: {translation: nl},
	pl: {translation: pl},
	pt: {translation: pt},
	ro: {translation: ro},
	ru: {translation: ru},
	sv: {translation: sv},
	th: {translation: th},
	tr: {translation: tr},
	uk: {translation: uk},
	vi: {translation: vi},
	zh: {translation: zh},
};

const fallbackLanguageTag: keyof typeof resources = 'en';

const appLanguage = (() => {
	const languages = Object.keys(resources);
	return findBestLanguageTag(languages)?.languageTag ?? fallbackLanguageTag;
})();

const i18nextOptions: InitOptions = {
	resources: resources,
	lng: appLanguage,
	fallbackLng: fallbackLanguageTag,
	interpolation: {
		escapeValue: false,
		skipOnVariables: false,
	},
};

i18n.use(initReactI18next).init(i18nextOptions).catch(console.error);

require('./dayjs');
dayjs.locale(appLanguage);

export default i18n;
