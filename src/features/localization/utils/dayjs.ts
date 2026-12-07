import dayjs from 'dayjs';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import updateLocale from 'dayjs/plugin/updateLocale';

dayjs.extend(localizedFormat);
dayjs.extend(updateLocale);

require('dayjs/locale/ca');
require('dayjs/locale/cs');
require('dayjs/locale/da');
require('dayjs/locale/de');
require('dayjs/locale/el');
require('dayjs/locale/en');
require('dayjs/locale/es');
require('dayjs/locale/fi');
require('dayjs/locale/fr');
require('dayjs/locale/hr');
require('dayjs/locale/hu');
require('dayjs/locale/id');
require('dayjs/locale/it');
require('dayjs/locale/ja');
require('dayjs/locale/nl');
require('dayjs/locale/pl');
require('dayjs/locale/pt');
require('dayjs/locale/ro');
require('dayjs/locale/ru');
require('dayjs/locale/sv');
require('dayjs/locale/th');
require('dayjs/locale/tr');
require('dayjs/locale/uk');
require('dayjs/locale/vi');
require('dayjs/locale/zh');

dayjs.updateLocale('en', {
	formats: {
		LT: 'hh:mm A',
	},
});
