/** Переклади сайту: ключем є український текст. {0}, {1} стоять замість змінних частин. */
const en: Record<string, string> = {
  // Складені тексти
  'Львів, площа Ринок, 50': '50 Rynok Square, Lviv',
  'Бронь №{0}: прийнято оплату оренди {1}, {2}': 'Booking No. {0}: rental payment of {1} received, {2}',
  'Бронь №{0}: повернуто оплату оренди {1}, {2}': 'Booking No. {0}: rental payment of {1} refunded, {2}',
  'Бронь №{0}: прийнято заставу {1}, {2}': 'Booking No. {0}: deposit of {1} received, {2}',
  'Бронь №{0}: повернуто заставу {1}, {2}': 'Booking No. {0}: deposit of {1} returned, {2}',
  'Ілюстрація костюма «{0}»': 'Illustration of the costume “{0}”',

  // Дати в готових текстах із сервера
  '{0} січня': '{0} January',
  '{0} лютого': '{0} February',
  '{0} березня': '{0} March',
  '{0} квітня': '{0} April',
  '{0} травня': '{0} May',
  '{0} червня': '{0} June',
  '{0} липня': '{0} July',
  '{0} серпня': '{0} August',
  '{0} вересня': '{0} September',
  '{0} жовтня': '{0} October',
  '{0} листопада': '{0} November',
  '{0} грудня': '{0} December',

  // web/pages/account-page.tsx
  'Мої дані': 'My details',
  'Дані не завантажились': 'Your details did not load',
  'Спробувати ще раз': 'Try again',
  'Завантажуємо…': 'Loading…',
  Пароль: 'Password',
  Приватність: 'Privacy',

  // web/pages/admin-costume-page.tsx
  'Адмін: костюм': 'Admin: costume',
  'Адмін: новий костюм': 'Admin: new costume',
  '← Усі костюми': '← All costumes',

  // web/pages/admin-costumes-page.tsx
  'Адмін: костюми': 'Admin: costumes',
  Костюми: 'Costumes',
  'Додати костюм': 'Add a costume',
  'без фото': 'no photo',
  'Комплекти: {0}': 'Sets: {0}',
  'Немає жодного повного комплекту': 'There is no complete set',
  'Сховано з каталогу': 'Hidden from the catalogue',
  'застава {0}': 'deposit {0}',

  // web/pages/admin-discounts-page.tsx
  'Адмін: знижки': 'Admin: discounts',
  'Знижки за тривалість': 'Discounts for longer rentals',
  'Діє одна знижка, найбільша за строком. Заставу вона не змінює, а в уже оформлених бронях ціна лишається старою.':
    'One discount applies, the one for the longest period reached. It does not change the deposit, and existing bookings keep their price.',
  'Знижок немає, ціна за кожну добу однакова.': 'There are no discounts, every day costs the same.',
  'Від скількох діб': 'From how many days',
  'Знижка, %': 'Discount, %',
  Прибрати: 'Remove',
  'Зберегти знижки': 'Save discounts',
  Додати: 'Add',
  Збережено: 'Saved',

  // web/pages/admin-log-page.tsx
  Усе: 'All',
  Система: 'System',
  Працівники: 'Staff',
  'Адмін: журнал': 'Admin: log',
  'Журнал операцій': 'Activity log',
  'Записів ще немає': 'There are no entries yet',
  'Не вдалося виконати задач: {0}': 'Tasks failed: {0}',
  'Фонові задачі працюють': 'Background tasks are running',
  ', у черзі {0}': ', {0} in the queue',
  'Листи клієнтам надсилаються.': 'Emails to clients are being sent.',
  'Листи вимкнено: на сервері не вказано BREVO_API_KEY і MAIL_FROM.':
    'Emails are off: BREVO_API_KEY and MAIL_FROM are not set on the server.',
  Повторити: 'Retry',

  // web/pages/admin-references-page.tsx
  'Адмін: довідники': 'Admin: reference data',
  Довідники: 'Reference data',
  Тематики: 'Themes',
  костюм: 'costume',
  костюми: 'costumes',
  костюмів: 'costumes',
  Назва: 'Name',
  Опис: 'Description',
  'Види речей': 'Types of pieces',
  '{0} на складі{1}': '{0} in stock{1}',
  річ: 'piece',
  речі: 'pieces',
  речей: 'pieces',
  'Наприклад, капелюх': 'For example, a hat',
  'Що не поєднується': 'What does not go together',
  'Правил ще немає, усе поєднується з усім.': 'There are no rules yet, everything goes with everything.',
  '{0} ({1}) і {2} ({3})': '{0} ({1}) and {2} ({3})',
  Виберіть: 'Choose',
  Колір: 'Colour',
  різні: 'any colour',
  'Виберіть річ і колір': 'Choose a piece and a colour',
  'Перша річ': 'First piece',
  'Друга річ': 'Second piece',
  'Пояснення для клієнта': 'Explanation for the client',
  'Наприклад, срібло губиться поруч із золотом': 'For example, silver gets lost next to gold',
  'Додати: {0}': 'Add: {0}',
  Змінити: 'Edit',
  Видалити: 'Delete',
  'Видалити «{0}»?': 'Delete “{0}”?',
  Зберегти: 'Save',
  Закрити: 'Close',

  // web/pages/admin-rules-page.tsx
  Бронювання: 'Bookings',
  'Підтверджувати броні автоматично': 'Confirm bookings automatically',
  'Якщо вимкнути, кожну бронь схвалює працівник.': 'If this is off, staff approve every booking.',
  'Резерв тримається, хвилин': 'Hold lasts, minutes',
  'Резервів одночасно на одного клієнта': 'Holds at a time per client',
  'Найкоротша оренда, діб': 'Shortest rental, days',
  'Найдовша оренда, діб': 'Longest rental, days',
  'Бронювати можна наперед, днів': 'Bookings can be made ahead, days',
  'Підготовка речей': 'Preparing the pieces',
  'Підготовка перед видачею, днів': 'Preparation before pick-up, days',
  'Чищення після повернення, днів': 'Cleaning after return, days',
  'Нові строки діють для нових броней.': 'New periods apply to new bookings.',
  'Скасування й запізнення': 'Cancellations and late returns',
  'Безкоштовне скасування, днів до видачі': 'Free cancellation, days before pick-up',
  '0: безкоштовно завжди.': '0: always free.',
  'Плата за пізнє скасування, % оренди': 'Late cancellation fee, % of the rental',
  'Закривати броні, які не забрали': 'Close bookings that were not picked up',
  'З такою самою платою, як за пізнє скасування.': 'With the same fee as for a late cancellation.',
  'Доба запізнення, % ціни доби': 'A day late, % of the daily price',
  'Разом не більше за заставу.': 'Never more than the deposit in total.',
  'Продовження й заміни': 'Extensions and replacements',
  'Погоджувати продовження автоматично': 'Approve extensions automatically',
  'Продовжувати без працівника, не більше діб': 'Extend without staff, up to days',
  'Підбирати заміну автоматично': 'Find replacements automatically',
  'Міняти річ у ремонті за стільки днів до видачі': 'Replace a piece under repair, days before pick-up',
  'Наскільки дорожчу річ може дати прокат, %': 'How much more expensive a free replacement can be, %',
  'Різницю клієнт не платить. Дорожчу заміну вирішує працівник.':
    'The client does not pay the difference. Staff decide on more expensive replacements.',
  'Чекати відповіді клієнта про заміну, годин': 'Wait for the client’s answer about a replacement, hours',
  Пошиття: 'Tailoring',
  'Пошиття одного костюма, днів': 'Making one costume, days',
  'Замовлень у роботі одночасно': 'Orders in progress at a time',
  'Коли їх більше, клієнт бачить довший строк.': 'When there are more, the client sees a longer time.',
  'Доплата клієнта, % вартості пошиття': 'Client’s share, % of the tailoring cost',
  'Доба оренди, % вартості пошиття': 'Rental per day, % of the tailoring cost',
  'Застава, % вартості пошиття': 'Deposit, % of the tailoring cost',
  'Чекати на передоплату, днів': 'Wait for the prepayment, days',
  'Потім замовлення закривається.': 'After that the order is closed.',
  'Адмін: правила': 'Admin: rules',
  'Правила прокату': 'Rental rules',
  'За ними система сама підтверджує броні, міняє речі й рахує плату. Кожна зміна потрапляє в журнал.':
    'The system uses them to confirm bookings, replace pieces and work out fees. Every change is logged.',
  'Зберегти правила': 'Save rules',
  'Перевірте позначені поля': 'Check the highlighted fields',
  'Збережено, правила вже діють': 'Saved, the rules are already in effect',

  // web/pages/admin-users-page.tsx
  Клієнт: 'Client',
  Менеджер: 'Manager',
  Адміністратор: 'Administrator',
  'Адмін: користувачі': 'Admin: users',
  Користувачі: 'Users',
  'Пошук користувача': 'Search for a user',
  'Ім’я, пошта чи телефон': 'Name, email or phone',
  'Нікого не знайдено': 'Nobody found',
  'Без імені': 'No name',
  бронь: 'booking',
  броні: 'bookings',
  броней: 'bookings',
  'Роль: {0}': 'Role: {0}',
  '{0}: зробити роль «{1}»?': '{0}: change the role to “{1}”?',
  'Це ви': 'This is you',

  // web/pages/booking-page.tsx
  'прокат поверне {0}': 'the shop will refund {0}',
  'до сплати під час видачі {0}': '{0} to pay at pick-up',
  'до сплати {0}': '{0} to pay',
  'оплата під час видачі': 'payment at pick-up',
  сплачено: 'paid',
  'Бронь №{0}': 'Booking No. {0}',
  'Такої броні немає': 'There is no such booking',
  'Мої бронювання': 'My bookings',
  'Бронь не завантажилась': 'The booking did not load',
  'Завантажуємо бронь…': 'Loading the booking…',
  'Комплект тримаємо для вас ще': 'We are holding the set for you for another',
  'Перевіряємо речі…': 'Checking the pieces…',
  'Підтвердити бронь': 'Confirm the booking',
  'Погоджуюся з умовами: застава {0} повертається після огляду, за пошкодження й запізнення прокат може утримати її частину. {1}':
    'I agree to the terms: the {0} deposit is returned after inspection, and the shop may keep part of it for damage or a late return. {1}',
  'Бронь прийнято, речі залишаються за вами': 'The booking is accepted, the pieces are yours',
  'Тут потрібна додаткова перевірка. Щойно вона завершиться, ви отримаєте сповіщення.':
    'An extra check is needed here. You will get a notification as soon as it is done.',
  'Усе перевірено, комплект чекає на вас {0}.': 'Everything is checked, the set will be waiting for you on {0}.',
  'Костюм ще шиється. Видамо його {0}.': 'The costume is still being made. You can pick it up on {0}.',
  'Замовлення на пошиття №{0}': 'Tailoring order No. {0}',
  'Костюм мали повернути {0}. Запізнення: {1}. Поверніть його якнайшвидше, щоб утримали менше із застави.':
    'The costume was due back on {0}. Late by {1}. Please return it as soon as possible so that less is kept from the deposit.',
  день: 'day',
  дні: 'days',
  днів: 'days',
  'Костюм у вас. Поверніть його до {0} включно.': 'The costume is with you. Please return it by {0} inclusive.',
  'Плата за скасування: {0}': 'Cancellation fee: {0}',
  'Підібрати інші дати чи комплект': 'Choose other dates or another set',
  'Час резерву минув, і речі знову вільні.': 'The hold has expired and the pieces are free again.',
  'Забронювати ще раз': 'Book again',
  'Показати вільні дати й інші комплекти': 'Show free dates and other sets',
  ', розмір {0}': ', size {0}',
  'Оренда й пошиття': 'Rental and tailoring',
  Оренда: 'Rental',
  'з них пошиття {0}': 'including tailoring {0}',
  Застава: 'Deposit',
  'Скасувати бронь': 'Cancel the booking',

  // web/pages/bookings-page.tsx
  'Список не завантажився': 'The list did not load',
  'Виберіть костюм і дати, а тут з’явиться ваша бронь.': 'Choose a costume and dates, and your booking will appear here.',
  'Бронювань ще немає': 'No bookings yet',
  'До каталогу': 'To the catalogue',
  Зараз: 'Now',
  'Активних броней немає': 'There are no active bookings',
  Історія: 'History',
  'Менеджер пропонує заміну': 'The manager offers a replacement',

  // web/pages/catalog-page.tsx
  Каталог: 'Catalogue',
  'Каталог костюмів': 'Costume catalogue',
  'Знайдені костюми': 'Costumes found',
  'Знайдено {0}': 'Found: {0}',
  Сортування: 'Sort by',
  Найдоречніші: 'Most relevant',
  Найпопулярніші: 'Most popular',
  'З найвищою оцінкою': 'Highest rated',
  'Спершу дешевші': 'Cheapest first',
  'Спершу дорожчі': 'Most expensive first',
  'Спершу нові': 'Newest first',
  'Перевірте фільтри': 'Check the filters',
  'Скинути фільтри': 'Reset filters',
  'Каталог не завантажився': 'The catalogue did not load',
  'Спробуйте інші дати, розмір або коротший запит.': 'Try other dates, another size or a shorter search.',
  'Нічого не знайшлося': 'Nothing found',

  // web/pages/constructor-page.tsx
  'Зараз немає жодного повного комплекту': 'There is no complete set right now',
  'Візьміть костюм за основу й зберіть його по-своєму. Ми одразу скажемо, що пасує, що вільне і скільки це коштує.':
    'Take a costume as a base and put it together your way. We will tell you straight away what matches, what is free and how much it costs.',
  'На малюнку базовий вигляд. Вибрані кольори перелічено поруч.':
    'The picture shows the basic look. The chosen colours are listed next to it.',
  Основа: 'Base',
  Розмір: 'Size',
  Дати: 'Dates',
  'Цей образ зібрати не вийде': 'This outfit cannot be put together',
  'Найближчий варіант: {0}': 'Closest option: {0}',
  'Взяти цей варіант': 'Take this option',
  'Іншого варіанта на ці дати немає. Спробуйте інший розмір.': 'There is no other option for these dates. Try another size.',
  'Резервуємо…': 'Holding…',
  'Зарезервувати на {0}': 'Hold for {0}',
  хвилину: 'minute',
  хвилини: 'minutes',
  хвилин: 'minutes',
  'Увійти й забронювати': 'Sign in and book',
  'Це ціна за одну добу. Вкажіть дати, щоб перевірити, чи все вільне, і забронювати.':
    'This is the price for one day. Add dates to check that everything is free and to book.',

  // web/pages/contacts-page.tsx
  Контакти: 'Contacts',
  'Зв’язатися з нами': 'Contact us',
  'Підкажемо з розміром, датами чи пошиттям. Телефонуйте в години роботи, а на листи відповідаємо протягом дня.':
    'We can help with sizes, dates or tailoring. Call during opening hours. We answer emails within a day.',
  'Пункт видачі': 'Pick-up point',
  'Тут ви приміряєте й забираєте костюм, сюди ж його повертаєте.':
    'You try on and pick up your costume here, and return it here too.',
  'Години роботи': 'Opening hours',
  'Відкрити карту': 'Open the map',

  // web/pages/costume-page.tsx
  'Можливо, його прибрали з прокату.': 'It may have been removed from the shop.',
  'Такого костюма немає': 'There is no such costume',
  'Сторінка не завантажилась': 'The page did not load',
  'Завантажуємо костюм': 'Loading the costume',
  'Оренда за добу': 'Rental per day',
  'Застава, повертається': 'Deposit, refundable',
  'Розміри комплекту': 'Set sizes',
  немає: 'none',
  'Що входить': 'What is included',
  'за бажанням': 'optional',
  'Змінити кольори й деталі': 'Change colours and details',
  'Умови прокату': 'Rental terms',

  // web/pages/error-page.tsx
  'Сторінка не змогла відкритися. Спробуйте почати з головної.': 'The page could not open. Try starting from the home page.',
  'Щось зламалося': 'Something broke',
  'На головну': 'Home page',

  // web/pages/favorites-page.tsx
  Обране: 'Favourites',
  'Обране не завантажилось': 'Favourites did not load',
  'Натисніть серце на костюмі, щоб не загубити його.': 'Tap the heart on a costume to keep it here.',
  'Тут поки порожньо': 'Nothing here yet',

  // web/pages/home-page.tsx
  'Куди збираєтеся?': 'Where are you going?',
  'З чого почати': 'Where to start',
  'Увесь комплект': 'The whole set',
  'Показуємо костюм, лише якщо на ваші дати вільна кожна його річ.':
    'We show a costume only if every piece of it is free on your dates.',
  '15 хвилин на роздуми': '15 minutes to think',
  'Поки ви вирішуєте, комплект зарезервовано й ніхто інший його не візьме.':
    'While you decide, the set is on hold and nobody else can take it.',
  'Річ зіпсувалась?': 'A piece got damaged?',
  'Менеджер запропонує заміну, а погодитися чи ні, вирішуєте ви.':
    'The manager will offer a replacement, and you decide whether to accept it.',
  бордовий: 'burgundy',
  золотий: 'gold',
  'Ким будете цього вечора?': 'Who will you be tonight?',
  'Прокат костюмів цілими комплектами: від маски до плаща, на дати, які потрібні вам.':
    'Costume rental in complete sets, from mask to cloak, for the dates you need.',
  'Підібрати образ': 'Find an outfit',
  'Переглянути костюми': 'Browse costumes',
  Плащ: 'Cloak',
  Маска: 'Mask',
  'Образ збирається цілком': 'The outfit comes together',

  // web/pages/login-page.tsx
  Вхід: 'Sign in',
  'Після входу можна бронювати костюми та зберегти свої мірки.':
    'Once signed in, you can book costumes and save your measurements.',
  Реєстрація: 'Sign up',
  'Забули пароль?': 'Forgot your password?',
  'Вкажіть пошту, і ми надішлемо посилання, щоб задати новий.': 'Enter your email and we will send a link to set a new one.',
  'Ще немає акаунта?': 'No account yet?',
  'Вже маєте акаунт?': 'Already have an account?',
  'Згадали?': 'Remembered it?',
  Зареєструватися: 'Create an account',
  Увійти: 'Sign in',

  // web/pages/looks-page.tsx
  'Мої образи': 'My outfits',
  'Образи не завантажились': 'Outfits did not load',
  'Збережених образів немає': 'No saved outfits',
  '{0}, розмір {1}': '{0}, size {1}',
  Відкрити: 'Open',

  // web/pages/manager-analytics-page.tsx
  'Кабінет: аналітика': 'Office: analytics',
  Аналітика: 'Analytics',
  'Рахуємо…': 'Calculating…',
  Період: 'Period',
  місяць: 'month',
  місяці: 'months',
  місяців: 'months',
  'Популярні костюми': 'Popular costumes',
  'П’ять костюмів, які брали найчастіше': 'The five costumes rented most often',
  'Найприбутковіші костюми': 'Most profitable costumes',
  'Оренда разом з утриманим за пошкодження й запізнення': 'Rentals plus what was kept for damage and late returns',
  'Чекають рішення': 'Waiting for a decision',
  'Видати сьогодні': 'Pick-ups today',
  'На руках': 'With clients',
  Прострочено: 'Overdue',
  'Речей у ремонті': 'Pieces under repair',
  'За цей період оренд ще не було.': 'There were no rentals in this period.',
  'Дохід: {0}': 'Income: {0}',
  'Видані й повернені костюми, без застав, за місяцем видачі':
    'Issued and returned costumes, without deposits, by month of pick-up',
  оренда: 'rental',
  оренди: 'rentals',
  оренд: 'rentals',
  Місяць: 'Month',
  Дохід: 'Income',
  Оренди: 'Rentals',
  Завантаженість: 'Utilisation',
  'Частка днів, коли речі були в оренді. До 10 найпопулярніших видів':
    'Share of days when the pieces were rented. Up to 10 most popular types',
  '{0}, {1} на складі': '{0}, {1} in stock',
  'Вид речі': 'Type of piece',
  Речей: 'Pieces',
  'Популярні тематики': 'Popular themes',
  'Кількість оренд. Костюм може належати до кількох тематик': 'Number of rentals. A costume can belong to several themes',
  Тематика: 'Theme',
  Скасування: 'Cancellations',
  'Усього за період створено {0}': '{0} created in the period in total',
  'Скасував клієнт': 'Cancelled by the client',
  'Скасував прокат': 'Cancelled by the shop',
  Відхилено: 'Declined',
  'Резерв минув': 'Hold expired',
  'Разом не відбулося': 'Did not take place in total',
  'Пошкодження й заміни': 'Damage and replacements',
  'Пошкодження за датою повернення, заміни за датою пропозиції': 'Damage by return date, replacements by offer date',
  'Пошкоджено речей': 'Pieces damaged',
  'Втрачено речей': 'Pieces lost',
  'Утримано за речі': 'Kept for pieces',
  'Запропоновано замін': 'Replacements offered',
  'Клієнт погодився': 'Client accepted',
  'Клієнт відмовився': 'Client declined',
  'Найчастіше псуються: {0}.': 'Damaged most often: {0}.',
  'Показати таблицею': 'Show as a table',

  // web/pages/manager-booking-page.tsx
  Зарезервовано: 'On hold',
  'Потребує рішення': 'Needs a decision',
  Підтверджено: 'Confirmed',
  Видано: 'Issued',
  Повернено: 'Returned',
  Скасовано: 'Cancelled',
  'чекає на клієнта': 'waiting for the client',
  'клієнт погодився': 'the client accepted',
  'клієнт відмовився': 'the client declined',
  відкликано: 'withdrawn',
  'Кабінет: бронь №{0}': 'Office: booking No. {0}',
  '← Усі бронювання': '← All bookings',
  'Клієнт запізнюється на {0}': 'The client is late by {0}',
  Костюм: 'Costume',
  '{0}, пошиття №{1}': '{0}, tailoring No. {1}',
  Строк: 'Period',
  'Оплата та застава': 'Payment and deposit',
  'Мірки клієнта': 'Client’s measurements',
  'Зріст {0}, груди {1}, талія {2}, стегна {3} см': 'Height {0}, chest {1}, waist {2}, hips {3} cm',
  'Не вказані': 'Not provided',
  'Відхилити бронь': 'Decline the booking',
  'Схвалити бронь': 'Approve the booking',
  Відхилити: 'Decline',
  'Видати можна з {0}.': 'Can be issued from {0}.',
  'Строк оренди минув, а костюм не забрали.': 'The rental period is over and the costume was not picked up.',
  'Речі комплекту': 'Pieces in the set',
  'Запропонувати іншу': 'Offer another one',
  'Запропонувати заміну': 'Offer a replacement',
  Заміни: 'Replacements',
  Відкликати: 'Withdraw',
  'Рішення та перевірки': 'Decisions and checks',
  автоматично: 'automatically',
  'Причина для клієнта': 'Reason for the client',
  'Речі одразу стануть вільними, плату за скасування не беремо': 'The pieces become free at once, no cancellation fee is charged',
  Назад: 'Back',

  // web/pages/manager-bookings-page.tsx
  'Потребують рішення': 'Need a decision',
  'До видачі': 'To issue',
  Завершені: 'Completed',
  'Усі броні підтверджено автоматично': 'All bookings were confirmed automatically',
  'Видавати нічого не треба': 'Nothing to issue',
  'Усі костюми на місці': 'All costumes are back',
  'Завершених броней ще немає': 'There are no completed bookings yet',
  'Кабінет: бронювання': 'Office: bookings',
  'Пошук броні': 'Search for a booking',
  'Номер чи клієнт': 'Number or client',
  'Нічого не знайдено': 'Nothing found',
  'Запізнення: {0}': 'Late by {0}',
  'Потрібна заміна речі': 'A piece needs replacing',
  'Прохання від клієнта': 'Request from the client',
  'Клієнт розглядає заміну': 'The client is considering a replacement',
  'Можна видавати': 'Ready to issue',
  'Не забрали вчасно': 'Not picked up on time',

  // web/pages/manager-calendar-page.tsx
  'Чекає рішення': 'Waiting for a decision',
  'Кабінет: календар': 'Office: calendar',
  Календар: 'Calendar',
  'Цього місяця броней немає': 'There are no bookings this month',
  'Зайнятість костюмів за днями': 'Costume bookings by day',
  'Бронь №{0}, {1}, {2}': 'Booking No. {0}, {1}, {2}',

  // web/pages/manager-cash-page.tsx
  'Кабінет: каса': 'Office: cash',
  Каса: 'Cash',
  'Оренда готівкою': 'Rental in cash',
  'Оренда карткою': 'Rental by card',
  'Утримано із застав': 'Kept from deposits',
  'Застави на руках зараз': 'Deposits held now',
  'Треба розрахуватися': 'To be settled',
  'Бронь №{0}, {1}': 'Booking No. {0}, {1}',
  доплатити: 'to collect',
  повернути: 'to refund',
  'Записи за місяць': 'Entries for the month',
  'Записів немає': 'There are no entries',

  // web/pages/manager-exceptions-page.tsx
  Відкриті: 'Open',
  Вирішені: 'Resolved',
  'Кабінет: винятки': 'Office: exceptions',
  Винятки: 'Exceptions',
  'Випадки, які не вдалося вирішити за правилами. Коли причина зникає, система закриває їх сама.':
    'Cases that the rules could not resolve. When the reason goes away, the system closes them itself.',
  'Усе вирішено автоматично': 'Everything was resolved automatically',
  'Вирішених винятків ще немає': 'There are no resolved exceptions yet',

  // web/pages/manager-items-page.tsx
  'На місці': 'In stock',
  'У клієнта': 'With a client',
  'Не повернули вчасно': 'Not returned on time',
  Чиститься: 'Being cleaned',
  'У ремонті': 'Under repair',
  Шиється: 'Being made',
  Списано: 'Written off',
  'Кабінет: склад': 'Office: stock',
  Склад: 'Stock',
  'Стан речі': 'Condition of the piece',
  'Усі речі': 'All pieces',
  'Пошук речі': 'Search for a piece',
  'Назва чи код': 'Name or code',
  Етикетки: 'Labels',
  'Додати річ': 'Add a piece',
  'Склад не завантажився': 'The stock did not load',
  'Таких речей немає': 'There are no such pieces',
  'На чистку': 'To cleaning',
  'У ремонт': 'To repair',
  Відремонтовано: 'Repaired',
  Списати: 'Write off',
  Почищено: 'Cleaned',
  'Повернути в прокат': 'Return to the shop',
  'Чекають броні:': 'Bookings waiting for it:',

  // web/pages/manager-labels-page.tsx
  'Кабінет: етикетки': 'Office: labels',
  '← Склад': '← Stock',
  'Надрукуйте, виріжте й прикріпіть до речей. Під час видачі й повернення менеджер сканує їх камерою.':
    'Print them, cut them out and attach them to the pieces. The manager scans them with a camera at pick-up and return.',
  'Які етикетки': 'Which labels',
  Друкувати: 'Print',
  'QR-код речі {0}': 'QR code of piece {0}',

  // web/pages/manager-order-page.tsx
  'Кабінет: пошиття №{0}': 'Office: tailoring No. {0}',
  '← Усі замовлення': '← All orders',
  'Передоплата {0}, чекаємо до {1} включно.': 'Prepayment {0}, waiting until {1} inclusive.',
  'Оплату прийнято, шиємо': 'Payment received, start sewing',
  'Костюм має бути готовий до {0}.': 'The costume must be ready by {0}.',
  'Запросити на примірку': 'Invite to a fitting',
  'Фото готового костюма для каталогу': 'Photos of the finished costume for the catalogue',
  'Костюм готовий': 'Costume is ready',
  'Костюм уже в каталозі.': 'The costume is already in the catalogue.',
  'Після повернення й чистки костюм сам з’явиться в каталозі.':
    'After the return and cleaning, the costume will appear in the catalogue by itself.',
  'Замовлення закрито.': 'The order is closed.',

  // web/pages/manager-orders-page.tsx
  'Чекають на вас': 'Waiting for you',
  'Чекають на клієнта': 'Waiting for the client',
  'У роботі': 'In progress',
  'Кабінет: пошиття': 'Office: tailoring',
  'Заявок на пошиття ще немає.': 'There are no tailoring requests yet.',

  // web/pages/manager-overview-page.tsx
  'Кабінет: огляд': 'Office: overview',
  Огляд: 'Overview',
  'Потребують вашого рішення': 'Need your decision',
  'Усі винятки': 'All exceptions',
  'Нічого не потрібно: система справляється сама.': 'Nothing is needed: the system is managing by itself.',
  'Останні автоматичні рішення': 'Latest automatic decisions',
  'Рішень ще немає.': 'There are no decisions yet.',
  'Прийняти сьогодні': 'Returns today',
  Запізнюються: 'Late',
  'Заявки на пошиття': 'Tailoring requests',
  'На чистці': 'Being cleaned',
  'Броней підтверджено без людини': 'Bookings confirmed without staff',
  '{0} з {1}': '{0} of {1}',
  'ще не було': 'none yet',
  'Замінено речей': 'Pieces replaced',
  'Продовжено оренд': 'Rentals extended',
  'Закрито прострочених резервів і броней': 'Expired holds and bookings closed',
  'Передано працівникам': 'Passed to staff',
  'Автоматично за 30 днів': 'Automatic over 30 days',

  // web/pages/manager-reviews-page.tsx
  'Чекають перевірки': 'Awaiting review',
  'На сайті': 'On the site',
  Відхилені: 'Declined',
  'Кабінет: відгуки': 'Office: reviews',
  Відгуки: 'Reviews',
  'Відгуки не завантажились': 'Reviews did not load',
  'Тут порожньо': 'Nothing here',
  'бронь №{0}': 'booking No. {0}',
  Опублікувати: 'Publish',
  'Прибрати із сайту': 'Remove from the site',

  // web/pages/matching-page.tsx
  'Підбір образу': 'Outfit finder',
  'Скажіть, коли свято і що вам до вподоби. Складемо комплекти з речей, які вільні саме на ці дати.':
    'Tell us when the party is and what you like. We will put together sets from pieces that are free on those very dates.',
  'Завантажуємо форму': 'Loading the form',
  'Для підбору достатньо дат і розміру, решта за бажанням.': 'Dates and a size are enough, the rest is optional.',
  'Тут з’являться ваші образи': 'Your outfits will appear here',
  'Підбір не вдався': 'The search failed',
  'Підбираємо образи': 'Looking for outfits',
  'Спробуйте інші дати{0} або перевірте мірки.': 'Try other dates{0} or check your measurements.',
  'Нічого не підійшло': 'Nothing suitable',
  ', більший бюджет': ', a bigger budget',
  '{0} на {1}, найкращі зверху': '{0} for {1}, best ones first',
  образ: 'outfit',
  образи: 'outfits',
  образів: 'outfits',

  // web/pages/measurements-page.tsx
  'Мої мірки': 'My measurements',
  'Виміряйте себе м’якою стрічкою. Мірки бачите лише ви та працівники прокату.':
    'Measure yourself with a soft tape. Only you and the shop staff can see your measurements.',
  'Мірки не завантажились': 'Measurements did not load',
  'Таблиця розмірів': 'Size chart',

  // web/pages/new-password-page.tsx
  'Новий пароль': 'New password',
  'Воно працює один раз і недовго.': 'It works once and only for a short time.',
  'Посилання вже не діє': 'The link no longer works',
  'Надіслати новий лист': 'Send a new email',
  'До мого кабінету': 'To my account',

  // web/pages/not-found-page.tsx
  'Сторінку не знайдено': 'Page not found',
  'Перевірте адресу або почніть із каталогу.': 'Check the address or start from the catalogue.',
  'Такої сторінки немає': 'There is no such page',

  // web/pages/notifications-page.tsx
  Сповіщення: 'Notifications',
  'Сповіщення не завантажились': 'Notifications did not load',
  'Тут з’являтимуться новини про ваші броні та нагадування про видачу й повернення.':
    'News about your bookings and reminders about pick-up and return will appear here.',
  'Поки що тихо': 'All quiet for now',

  // web/pages/order-page.tsx
  'Майстер перевіряє ціну й строк. Щойно він відповість, ви отримаєте сповіщення.':
    'The tailor is checking the price and timing. You will get a notification as soon as they reply.',
  'Майстер пропонує: пошиття {0}, видача {1}.': 'The tailor offers: tailoring {0}, pick-up on {1}.',
  'Щоб ми почали шити, сплатіть у прокаті {0} до {1} включно.':
    'For us to start sewing, please pay {0} at the shop by {1} inclusive.',
  'Костюм уже шиють. Видача {0}.': 'The costume is being made. Pick-up on {0}.',
  'Завітайте до прокату на примірку, щоб костюм сів ідеально.':
    'Please come to the shop for a fitting so that the costume sits perfectly.',
  'Костюм уже в каталозі, його можуть орендувати й інші.': 'The costume is already in the catalogue and others can rent it too.',
  'Костюм готовий. Видача {0}.': 'The costume is ready. Pick-up on {0}.',
  'Прокат не зможе пошити цей костюм.': 'The shop cannot make this costume.',
  'Замовлення скасовано.': 'The order is cancelled.',
  'Пошиття №{0}': 'Tailoring No. {0}',
  'Скасувати заявку?': 'Cancel the request?',
  'Майстер: {0}': 'Tailor: {0}',
  Погоджуюся: 'I agree',
  'Скасувати заявку': 'Cancel the request',
  'Костюм у каталозі': 'Costume in the catalogue',

  // web/pages/orders-page.tsx
  'Замовити костюм': 'Order a costume',
  'Опишіть образ, якого немає в каталозі, і ми його пошиємо.':
    'Describe a look that is not in the catalogue and we will make it.',
  'Замовлень ще немає': 'No orders yet',

  // web/pages/privacy-page.tsx
  'Які дані ми зберігаємо': 'What data we keep',
  'Пошту, а також ім’я й телефон, якщо ви їх вказали.': 'Your email, and your name and phone if you gave them.',
  'Мірки, якщо ви їх зберегли: зріст, груди, талію та стегна.':
    'Your measurements if you saved them: height, chest, waist and hips.',
  'Заявки на пошиття: опис образу, побажання, мірки й фото-приклади.':
    'Tailoring requests: description of the look, wishes, measurements and example photos.',
  'Бронювання, прохання щодо них, розрахунки й записи про стан повернених речей.':
    'Bookings, requests about them, payments and notes on the condition of returned pieces.',
  'Обране, збережені образи, відгуки та сповіщення.': 'Favourites, saved outfits, reviews and notifications.',
  'Пароль зберігає сервіс входу Supabase у захищеному вигляді. Ми його не бачимо.':
    'The password is kept by the Supabase sign-in service in protected form. We do not see it.',
  'Вхід через Google': 'Signing in with Google',
  'Google передає нам ваше ім’я, адресу пошти, посилання на фото профілю та номер акаунта Google. Пароль від Google ми не отримуємо.':
    'Google gives us your name, email address, a link to your profile photo and your Google account number. We do not receive your Google password.',
  'Ім’я й пошта потрібні, щоб створити ваш акаунт і впізнати вас наступного разу. Фото профілю сайт не використовує.':
    'Your name and email are needed to create your account and recognise you next time. The site does not use your profile photo.',
  'Доступу до ваших листів, файлів, контактів чи календаря сайт не просить.':
    'The site does not ask for access to your mail, files, contacts or calendar.',
  'Дані з Google ми не продаємо, не передаємо для реклами й не використовуємо для інших цілей.':
    'We do not sell Google data, pass it on for advertising or use it for other purposes.',
  'Навіщо це потрібно': 'Why it is needed',
  'Оформити бронь, видати й прийняти костюм, порахувати оплату та заставу.':
    'To make a booking, issue and take back the costume, and work out the payment and deposit.',
  'Порадити розмір і костюм за вашими мірками.': 'To suggest a size and a costume based on your measurements.',
  'Повідомити про зміни у вашій броні.': 'To tell you about changes to your booking.',
  'Хто бачить дані': 'Who sees the data',
  'Ви та працівники прокату, які опрацьовують ваші бронювання.': 'You and the shop staff who handle your bookings.',
  'Назву, опис і фото готового костюма, пошитого на замовлення, бачать усі, коли він з’являється в каталозі. Побажання, мірки й фото-приклади лишаються у вас і працівників.':
    'Everyone can see the name, description and photos of a finished made-to-order costume once it appears in the catalogue. Wishes, measurements and example photos stay with you and the staff.',
  'Ім’я біля опублікованого відгуку бачать усі. Пошта й телефон у відгуках не показуються.':
    'Everyone can see the name next to a published review. Email and phone are not shown in reviews.',
  'Сайт працює на сервісах Vercel, Render і Supabase. Вони зберігають дані або передають їх, а також можуть обробляти технічні відомості, як-от IP-адресу.':
    'The site runs on Vercel, Render and Supabase. They store or transmit the data and may also process technical information such as your IP address.',
  'Карту пункту видачі показує OpenStreetMap. Він отримує вашу IP-адресу, коли ви відкриваєте сторінку з картою.':
    'The pick-up point map is provided by OpenStreetMap. It receives your IP address when you open a page with the map.',
  'Якщо ввімкнено листи, вашу адресу й текст листа отримує сервіс розсилки Brevo. Листи можна вимкнути в розділі «Мої дані».':
    'If emails are on, the Brevo mailing service receives your address and the text of the email. You can turn emails off under “My details”.',
  'Що зберігає браузер': 'What the browser keeps',
  'Вибрану тему й мову сайту.': 'The theme and language you chose.',
  'Ваш вхід, щоб не вводити пароль щоразу. Він зникає, коли ви виходите з акаунта.':
    'Your sign-in, so that you do not type the password every time. It disappears when you sign out.',
  'Рекламних міток і лічильників відвідувань на сайті немає.': 'There are no advertising tags or visitor counters on the site.',
  'Політика конфіденційності': 'Privacy policy',
  'Alterwear допомагає вибрати й забронювати костюм. Тут пояснено, які дані для цього потрібні та як ними керувати. Чинна з 26 грудня 2026 року.':
    'Alterwear helps you choose and book a costume. This page explains what data that takes and how to manage it. In effect from 26 December 2026.',
  'Як керувати даними': 'How to manage your data',
  'У розділі': 'Under',
  'можна змінити ім’я й телефон, завантажити свої дані або видалити акаунт. Після видалення зникають ім’я, пошта, телефон, мірки, побажання й приклади до пошиття, обране, образи, сповіщення та вхід. Бронювання й відгуки лишаються в обліку прокату, але вже без вашого імені та контактів. У колишніх працівників прокату пошта лишається в журналі змін ролей. Акаунт із незавершеною бронню можна видалити після її завершення або скасування.':
    'you can change your name and phone, download your data or delete your account. Deleting removes your name, email, phone, measurements, tailoring wishes and examples, favourites, outfits, notifications and sign-in. Bookings and reviews stay in the shop’s records, but without your name and contacts. For former shop staff, the email stays in the log of role changes. An account with an unfinished booking can be deleted once the booking is completed or cancelled.',
  '«Мої дані»': '“My details”',
  'Доступ сайту до акаунта Google можна будь-коли забрати в':
    'You can withdraw the site’s access to your Google account at any time in',
  'налаштуваннях Google': 'your Google settings',

  // web/pages/tailoring-page.tsx

  // web/widgets/account-layout.tsx
  Мірки: 'Measurements',
  'Мій кабінет': 'My account',

  // web/widgets/costume-nav.tsx
  'Інші костюми': 'Other costumes',

  // web/widgets/layout.tsx
  Прокат: 'Shop',
  Вийти: 'Sign out',
  'Перейти до вмісту': 'Skip to content',
  Меню: 'Menu',
  'Головне меню': 'Main menu',
  Підбір: 'Finder',
  'Одяг для вашого другого «я»': 'Clothes for your other self',

  // web/widgets/manager-layout.tsx
  Знижки: 'Discounts',
  Правила: 'Rules',
  Журнал: 'Log',
  'Кабінет прокату': 'Shop office',

  // web/widgets/theme-switch.tsx
  'Світла тема': 'Light theme',
  'Темна тема': 'Dark theme',

  // web/entities/booking/availability-calendar.tsx
  Пн: 'Mon',
  Вт: 'Tue',
  Ср: 'Wed',
  Чт: 'Thu',
  Пт: 'Fri',
  Сб: 'Sat',
  Нд: 'Sun',
  вільно: 'free',
  'є з іншою комплектацією': 'available as a different set',
  зайнято: 'taken',
  'вибрати не можна': 'cannot be chosen',
  'Попередній місяць': 'Previous month',
  'Наступний місяць': 'Next month',

  // web/entities/booking/cancel-terms.ts
  'Скасувати бронь можна безкоштовно.': 'The booking can be cancelled free of charge.',
  'до дня видачі': 'before the pick-up day',
  'щонайменше за {0} до видачі': 'at least {0} before pick-up',
  'Скасувати безкоштовно можна {0}, пізніше це коштує {1}% ціни оренди.':
    'Free cancellation is possible {0}, later it costs {1}% of the rental price.',
  'Скасувати бронь? Пошиття вже оплачено й почалося, тому {0} не повертаємо.':
    'Cancel the booking? The tailoring is paid for and has started, so {0} will not be refunded.',
  'Скасувати бронь? Безкоштовний строк минув, скасування коштує {0}.':
    'Cancel the booking? The free cancellation period is over, cancelling costs {0}.',
  'Скасувати бронь безкоштовно? Дати одразу стануть вільними для інших.':
    'Cancel the booking free of charge? The dates will become free for others at once.',

  // web/entities/booking/checks.tsx
  'Не пройдено перевірок: {0} з {1}': 'Checks failed: {0} of {1}',
  'Пройдено перевірок: {0}': 'Checks passed: {0}',

  // web/entities/booking/item-text.ts
  'на чистці': 'being cleaned',
  'у ремонті': 'under repair',
  списано: 'written off',
  'ще шиється': 'still being made',
  'не повернули вчасно': 'not returned on time',

  // web/entities/booking/payment-text.tsx
  Готівка: 'Cash',
  Картка: 'Card',
  'Оплата оренди': 'Rental payment',
  'Повернення оплати': 'Payment refund',
  'Повернення застави': 'Deposit refund',
  'Спосіб розрахунку': 'Payment method',

  // web/entities/booking/settlement-summary.tsx
  Річ: 'Piece',
  Повернення: 'Return',
  'Запізнення, {0}': 'Late return, {0}',
  'без доплати': 'no charge',
  втрачено: 'lost',
  пошкоджено: 'damaged',
  'Повернуто застави': 'Deposit returned',

  // web/entities/booking/status-badge.tsx
  Резерв: 'On hold',
  Перевіряємо: 'Under review',

  // web/entities/costume/costume-card.tsx
  'за добу': 'per day',
  'Розміри: {0}': 'Sizes: {0}',
  'Зараз немає повного комплекту': 'No complete set right now',

  // web/entities/costume/costume-grid.tsx
  'Завантажуємо костюми': 'Loading costumes',

  // web/entities/costume/favorite-button.tsx
  'Прибрати з обраного': 'Remove from favourites',
  'Додати в обране': 'Add to favourites',

  // web/entities/costume/no-photo.tsx
  'Фото скоро буде': 'Photo coming soon',

  // web/entities/costume/rating.tsx
  'Оцінка {0} з 5': 'Rated {0} out of 5',
  Оцінка: 'Rating',
  відгук: 'review',
  відгуки: 'reviews',
  відгуків: 'reviews',
  '{0} з 5': '{0} out of 5',

  // web/entities/costume/size-table.tsx
  Зріст: 'Height',
  Груди: 'Chest',
  Талія: 'Waist',
  Стегна: 'Hips',
  'Мірки в сантиметрах': 'Measurements in centimetres',

  // web/entities/notification/bell.tsx
  'Сповіщення: {0}': 'Notifications: {0}',
  нове: 'new',
  нові: 'new',
  нових: 'new',

  // web/entities/pickup/pickup-point.tsx
  'Карта: {0}': 'Map: {0}',
  'Де забрати й повернути костюм': 'Where to pick up and return the costume',

  // web/entities/session/require-role.tsx
  'Увійдіть, щоб побачити сторінку': 'Sign in to see this page',
  'Сторінка лише для менеджера': 'This page is for managers only',
  'Сторінка лише для адміністратора': 'This page is for administrators only',
  'Перевіряємо доступ…': 'Checking access…',
  'Увійдіть з іншим акаунтом.': 'Sign in with another account.',

  // web/entities/session/require-session.tsx
  'Перевіряємо вхід…': 'Checking your sign-in…',

  // web/entities/tailoring/order-details.tsx
  Прийнято: 'Accepted',
  Шиємо: 'Sewing',
  Примірка: 'Fitting',
  Готово: 'Ready',
  'Видача й повернення': 'Pick-up and return',
  'Доплата за пошиття': 'Tailoring fee',
  Видалено: 'Deleted',
  'Найближчий розмір {0}': 'Closest size {0}',
  Образ: 'Look',
  Побажання: 'Wishes',
  'Приклад {0}': 'Example {0}',

  // web/entities/tailoring/tailoring.ts
  Розглядаємо: 'Under review',
  'Чекає на відповідь': 'Waiting for an answer',
  Відмовлено: 'Declined',

  // web/features/account/privacy.tsx
  'Мірки бачите ви та працівник прокату, який видає вам костюм. Ім’я біля відгуку видно всім, пошту й телефон лише працівникам прокату.':
    'Your measurements are visible to you and the staff member who issues your costume. Everyone sees the name next to a review, only shop staff see your email and phone.',
  'Завантажити мої дані': 'Download my data',
  'Видалити акаунт': 'Delete my account',
  'Видалити акаунт? Ім’я, пошта, телефон, мірки, обране й образи зникнуть назавжди.':
    'Delete the account? Your name, email, phone, measurements, favourites and outfits will disappear for good.',

  // web/features/account/profile-form.tsx
  'Ім’я': 'Name',
  Телефон: 'Phone',
  'Щоб прокат міг зв’язатися щодо броні': 'So that the shop can contact you about a booking',
  Пошта: 'Email',
  'Надсилати сповіщення й нагадування на пошту': 'Send notifications and reminders by email',

  // web/features/admin/costume-form.tsx
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. Прати й чистити костюм не потрібно, це робимо ми.':
    'Minimum rental: one day. The deposit is returned after the pieces are inspected. You do not need to wash or clean the costume, we do that.',
  'Новий костюм': 'New costume',
  'Ціна за добу, грн': 'Price per day, UAH',
  'Базова. Дорожчі варіанти речей додають різницю самі.':
    'Base price. More expensive versions of pieces add the difference themselves.',
  'Застава, грн': 'Deposit, UAH',
  Фото: 'Photos',
  Головне: 'Main',
  'Зробити головним': 'Make main',
  'Додати фото': 'Add photos',
  '3D-модель': '3D model',
  'Модель додано. На сторінці костюма її можна крутити й наближати.':
    'The model has been added. It can be rotated and zoomed on the costume page.',
  'Костюм уже має готову модель. Завантажений файл її замінить.':
    'The costume already has a ready model. An uploaded file will replace it.',
  'Файл GLB до 10 МБ. Зріст і положення на подіумі підберемо самі.':
    'A GLB file up to 10 MB. We set the height and position on the stage ourselves.',
  'Прибрати модель': 'Remove the model',
  'Замінити модель': 'Replace the model',
  'Додати модель': 'Add a model',
  Комплектація: 'Set contents',
  'На складі немає жодної': 'None in stock',
  'Додати річ до комплекту': 'Add a piece to the set',
  'Додати річ до комплекту…': 'Add a piece to the set…',
  'Потрібної речі немає в списку? Додайте її в': 'Is the piece you need not on the list? Add it in the',
  довідниках: 'reference data',
  'Показувати в каталозі': 'Show in the catalogue',
  'Зберегти зміни': 'Save changes',
  'Створити костюм': 'Create the costume',

  // web/features/admin/item-form.tsx
  'Код на бирці': 'Code on the tag',
  'Наприклад, D-010': 'For example, D-010',
  'Без розміру': 'No size',

  // web/features/auth/auth-errors.ts
  'Неправильна пошта або пароль.': 'Wrong email or password.',
  'Підтвердьте пошту: ми надіслали на неї лист із посиланням.': 'Confirm your email: we have sent you a message with a link.',
  'Ця пошта вже зареєстрована. Спробуйте увійти.': 'This email is already registered. Try signing in.',
  'Пароль надто простий. Додайте літери, цифри або зробіть його довшим.':
    'The password is too simple. Add letters or digits, or make it longer.',
  'Новий пароль має відрізнятися від старого.': 'The new password must differ from the old one.',
  'Для зміни пароля увійдіть ще раз.': 'Sign in again to change the password.',
  'Забагато спроб. Зачекайте кілька хвилин.': 'Too many attempts. Wait a few minutes.',
  'Забагато листів за короткий час. Спробуйте пізніше.': 'Too many emails in a short time. Try again later.',
  'Щось пішло не так. Спробуйте ще раз.': 'Something went wrong. Try again.',

  // web/features/auth/auth-form.tsx
  'Вкажіть адресу на зразок name@example.com': 'Enter an address like name@example.com',
  'Вкажіть пароль': 'Enter a password',
  'Вкажіть ім’я': 'Enter your name',
  'Вхід ще не налаштовано. Впишіть адресу проєкту Supabase та ключ у файл':
    'Sign-in is not set up yet. Put the Supabase project address and key into the file',
  'Ми надіслали лист на': 'We have sent an email to',
  '. Відкрийте посилання в ньому, щоб завершити реєстрацію.': '. Open the link in it to finish signing up.',

  // web/features/auth/forgot-password-form.tsx
  'Вхід ще не налаштовано.': 'Sign-in is not set up yet.',
  'Якщо на': 'If',
  'є акаунт, туди прийде лист із посиланням для нового пароля.':
    'has an account, an email with a link for a new password will arrive there.',
  'Надіслати лист': 'Send the email',

  // web/features/auth/google-button.tsx
  'Увійти через Google не вийшло. Спробуйте ще раз.': 'Signing in with Google did not work. Try again.',
  'Відкриваємо Google…': 'Opening Google…',
  'Продовжити з Google': 'Continue with Google',
  'або з поштою': 'or with email',

  // web/features/auth/google.ts
  'Вхід через Google скасовано. Спробуйте ще раз або увійдіть із поштою.':
    'Signing in with Google was cancelled. Try again or sign in with your email.',
  'Увійти через Google не вийшло. Спробуйте ще раз або увійдіть із поштою.':
    'Signing in with Google did not work. Try again or sign in with your email.',

  // web/features/auth/new-password-form.tsx
  'Зберегти пароль': 'Save the password',
  'Пароль змінено': 'The password has been changed',

  // web/features/booking/availability-panel.tsx
  'Натисніть день видачі, потім день повернення.': 'Click the pick-up day, then the return day.',
  доба: 'day',
  доби: 'days',
  діб: 'days',
  Скинути: 'Clear',
  'Перевіряємо кожну річ…': 'Checking every piece…',
  'Деталі цього місяця': 'Details for this month',
  'зайнято {0}': '{0} taken',
  '{0} лише інший колір': '{0} only in another colour',
  'вільно щодня': 'free every day',
  'У деякі червоні дні речі вільні, але не поєднуються між собою.':
    'On some red days the pieces are free but do not go together.',
  'Весь комплект вільний': 'The whole set is free',
  'Вільно, але з іншою комплектацією': 'Free, but as a different set',
  'На ці дати комплект зайнятий': 'The set is taken on these dates',
  'Інші комплекти на ці дати': 'Other sets for these dates',
  'Інше поєднання кольорів': 'Another combination of colours',
  '{0} разом': '{0} in total',
  'Найближчі вільні дати': 'Nearest free dates',
  'Інші костюми на ці дати': 'Other costumes for these dates',
  '{0} за добу': '{0} per day',
  'Іншого варіанта після {0} теж немає. Спробуйте інший розмір.': 'There is no other option after {0} either. Try another size.',

  // web/features/booking/booking-form.tsx
  'Зараз немає повного комплекту цього костюма.': 'There is no complete set of this costume right now.',
  Забронювати: 'Book',
  'Виберіть розмір, і ми покажемо вільні дати.': 'Choose a size and we will show the free dates.',
  'Додати до образу': 'Add to the outfit',
  '+{0} за добу': '+{0} per day',
  'Оплата й видача в прокаті: {0}.': 'Payment and pick-up at the shop: {0}.',

  // web/features/booking/price-summary.tsx
  'Костюм, {0}': 'Costume, {0}',
  'Доплата за варіант речей': 'Surcharge for the chosen pieces',
  'Додаткові деталі': 'Extra details',
  'Знижка {0}% за тривалість': '{0}% discount for the length',
  Разом: 'Total',
  'Застава, повертається після огляду': 'Deposit, returned after inspection',

  // web/features/catalog-filters/catalog-filters.tsx
  'Будь-яка': 'Any',
  'До 300 грн': 'Up to 300 UAH',
  'До 400 грн': 'Up to 400 UAH',
  'До 500 грн': 'Up to 500 UAH',
  'Сховати фільтри': 'Hide filters',
  'Фільтри: {0}': 'Filters: {0}',
  Фільтри: 'Filters',
  Усі: 'All',
  'Ціна за добу': 'Price per day',
  'Колір{0}': 'Colour{0}',
  'Вільний на дати': 'Free on dates',
  Видача: 'Pick-up',
  Пошук: 'Search',
  'Наприклад, пірат': 'For example, pirate',

  // web/features/look-builder/part-picker.tsx
  'Без цього': 'Without it',
  ', зайнято': ', taken',
  ', не пасує': ', does not match',
  'Немає у вашому розмірі': 'Not available in your size',

  // web/features/look-builder/save-look.tsx
  ', щоб зберегти образ.': ', to save the outfit.',
  Увійдіть: 'Sign in',
  'Зберегти образ': 'Save the outfit',
  'Збережено.': 'Saved.',

  // web/features/matching/match-card.tsx
  'Чому цей образ': 'Why this outfit',
  'Зверніть увагу:': 'Please note:',

  // web/features/matching/matching-form.tsx
  'Зріст, см': 'Height, cm',
  'Груди, см': 'Chest, cm',
  'Талія, см': 'Waist, cm',
  'Стегна, см': 'Hips, cm',
  'Коли потрібен костюм': 'When you need the costume',
  Посадка: 'Fit',
  'За мірками': 'By measurements',
  'За розміром': 'By size',
  'Будь-який': 'Any',
  'Бюджет, грн': 'Budget, UAH',
  'За весь строк, без застави. Можна не вказувати.': 'For the whole period, without the deposit. Optional.',
  'Не показувати дорожчих за бюджет': 'Do not show anything over the budget',
  'Додавати маски й інші деталі': 'Add masks and other details',
  'Підбираємо…': 'Searching…',

  // web/features/measurements/measurements-form.tsx
  'Без взуття, від підлоги до маківки': 'Without shoes, from the floor to the top of the head',
  'По найширшій частині': 'Around the widest part',
  'По найвужчій частині, стрічку не затягуйте': 'Around the narrowest part, do not pull the tape tight',
  'Зберегти мірки': 'Save measurements',
  'Видалити мірки': 'Delete measurements',
  'Мірки збережено': 'Measurements saved',

  // web/features/rental/alternatives.tsx
  'Інший костюм': 'Another costume',
  'Якщо комплект не вийде зібрати, запропонуйте клієнтові те, що вільне на його дати.':
    'If the set cannot be put together, offer the client something that is free on their dates.',
  'Показати вільні костюми': 'Show free costumes',
  'Шукаємо…': 'Searching…',
  'На ці дати немає іншого повного комплекту в розмірі клієнта.':
    'There is no other complete set in the client’s size for these dates.',
  '{0} за добу · {1}': '{0} per day · {1}',
  'Надіслано клієнтові': 'Sent to the client',
  Запропонувати: 'Offer',

  // web/features/rental/booking-payments.tsx
  Розрахунки: 'Payments',
  'Оренду ще не сплачено': 'The rental is not paid yet',
  'Клієнту треба повернути': 'To refund to the client',
  '. Можна прийняти зараз або під час видачі.': '. It can be taken now or at pick-up.',
  'Прийняти оплату': 'Take the payment',
  'Повернути гроші': 'Refund the money',

  // web/features/rental/client-requests.tsx
  'розглядає працівник прокату': 'being considered by shop staff',
  погоджено: 'approved',
  відхилено: 'declined',
  'Продовжити до {0}, доплата {1}': 'Extend until {0}, extra charge {1}',
  'Замінити річ: {0}': 'Replace a piece: {0}',
  'з комплекту': 'from the set',
  'Відкликати прохання': 'Withdraw the request',
  'Продовжити оренду': 'Extend the rental',
  'Замінити річ': 'Replace a piece',
  'Перевіряємо…': 'Checking…',
  'Дивимося, до якого дня костюм вільний…': 'Checking until which day the costume is free…',
  'Продовжити не вийде: далі ці речі заброньовані або досягнуто найдовшого строку оренди.':
    'It cannot be extended: the pieces are booked afterwards or the longest rental has been reached.',
  'Повернути до': 'Return by',
  'Виберіть день': 'Choose a day',
  '{0}, доплата {1}': '{0}, extra charge {1}',
  'До {0} погоджуємо одразу, довше розглядає працівник прокату.':
    'Up to {0} we approve at once, longer extensions are considered by shop staff.',
  Продовжити: 'Extend',
  'Що замінити': 'What to replace',
  'На що': 'With what',
  'Шукаємо вільні речі, які пасують…': 'Looking for free pieces that match…',
  '· інший розмір': '· different size',
  'Потрібної тут немає': 'What I need is not here',
  'Вільної заміни зараз немає, запитати прокат': 'There is no free replacement right now, ask the shop',
  'Що не так або чого хочеться': 'What is wrong or what you would like',
  'Наприклад, інший колір чи більший розмір': 'For example, another colour or a bigger size',
  Замінити: 'Replace',
  'Надіслати прохання': 'Send the request',

  // web/features/rental/exception-list.tsx
  'Підтвердження броні': 'Booking confirmation',
  'Заміна речі': 'Piece replacement',
  'Продовження оренди': 'Rental extension',
  'Прострочене повернення': 'Overdue return',
  'Костюм не забрали': 'Costume not picked up',
  'Костюм ще шиється': 'The costume is still being made',
  'Збій під час опрацювання': 'Processing failure',
  'Бронь №{0}, {1}. {2}, видача {3}': 'Booking No. {0}, {1}. {2}, pick-up on {3}',
  'Відкрити бронь': 'Open the booking',
  'Вирішено інакше': 'Resolved in another way',
  'Що ви зробили': 'What you did',
  'Пояснення збережеться в журналі': 'The explanation will be kept in the log',
  'Закрити випадок': 'Close the case',

  // web/features/rental/issue-form.tsx
  'Річ {0} не з цієї броні': 'Piece {0} is not from this booking',
  'Відскануйте етикетку на кожній речі або введіть код із бирки.': 'Scan the label on every piece or type the code from the tag.',
  '✓ Перевірено': '✓ Checked',
  'Чекає перевірки': 'To be checked',
  'Узяти з клієнта': 'To take from the client',
  'Гроші отримано, видати': 'Money received, issue',
  'Лишилося перевірити: {0}': 'Left to check: {0}',

  // web/features/rental/replacement-decision.tsx
  'Ціна броні не зміниться.': 'The booking price will not change.',
  'Бронь подорожчає на {0}.': 'The booking will cost {0} more.',
  'Бронь подешевшає на {0}.': 'The booking will cost {0} less.',
  'Пропонуємо заміну речі': 'We offer to replace a piece',
  Пропонуємо: 'We offer',
  'Погодитися на заміну': 'Accept the replacement',
  Відмовитися: 'Decline',

  // web/features/rental/replacement-form.tsx
  'Вільні на ці дати': 'Free on these dates',
  'Вільних речей цього виду немає.': 'There are no free pieces of this type.',
  'Наприклад, річ у ремонті': 'For example, the piece is under repair',
  'Надіслати клієнту': 'Send to the client',

  // web/features/rental/request-decision.tsx
  'Клієнт просить продовжити оренду': 'The client asks to extend the rental',
  'Клієнт просить замінити річ': 'The client asks to replace a piece',
  'До {0}, доплата {1}': 'Until {0}, extra charge {1}',
  'Відповідь клієнту, за бажанням': 'Reply to the client, optional',
  'Підібрати заміну': 'Find a replacement',
  Відмовити: 'Decline',

  // web/features/rental/return-form.tsx
  'Ще не перевірено: {0}': 'Not checked yet: {0}',
  'Утримати можна не більше за заставу': 'You cannot keep more than the deposit',
  'Прийняти повернення': 'Accept the return',
  'Скануйте етикетки й оглядайте речі. Пошкоджена піде в ремонт і зникне з каталогу.':
    'Scan the labels and inspect the pieces. A damaged one will go to repair and disappear from the catalogue.',
  'Стан: {0}': 'Condition: {0}',
  'Ще не перевірено': 'Not checked yet',
  'Усе гаразд': 'All good',
  Пошкоджено: 'Damaged',
  Втрачено: 'Lost',
  Примітка: 'Note',
  'Що пошкоджено': 'What is damaged',
  'Утримати, грн': 'To keep, UAH',
  'Запізнення на {0}, грн': '{0} late, UAH',
  'Пораховано за правилами прокату, можна змінити': 'Calculated by the shop rules, can be changed',
  Утримати: 'To keep',
  'Доплата за оренду': 'Rental balance due',
  'Зайва оплата оренди': 'Rental overpayment',
  'Віддати клієнту': 'To give back to the client',
  'Прийняти костюм': 'Accept the costume',

  // web/features/reviews/costume-reviews.tsx
  'Ще ніхто не написав. Після оренди ви зможете бути першими.': 'Nobody has written yet. After a rental you can be the first.',

  // web/features/reviews/review-form.tsx
  'Дякуємо! Відгук з’явиться на сторінці костюма після перевірки.':
    'Thank you! The review will appear on the costume page after a check.',
  'Відгук опубліковано.': 'The review is published.',
  'Відгук не пройшов перевірку. Ви можете його змінити.': 'The review did not pass the check. You can change it.',
  'Ваш відгук': 'Your review',
  'Як вам костюм?': 'How did you like the costume?',
  'Відгук, за бажанням': 'Review, optional',
  'Як сидів костюм, що сподобалося': 'How the costume fitted, what you liked',
  'Надіслати відгук': 'Send the review',

  // web/features/smart-fit/smart-fit.tsx
  'Ваш розмір': 'Your size',
  ', і ми порадимо розмір та попередимо, де може тиснути.': ', and we will suggest a size and warn you where it may be tight.',
  'Вкажіть свої мірки': 'Enter your measurements',
  Радимо: 'We recommend',
  'Жоден із розмірів не підійде за вашими мірками. Спробуйте інший костюм.':
    'None of the sizes will fit your measurements. Try another costume.',
  'Вибрати розмір {0}': 'Choose size {0}',
  'не підійде': 'will not fit',
  'Усі мірки в межах розміру': 'All measurements are within the size',
  'Змінити мірки': 'Change measurements',

  // web/features/tailoring/order-review.tsx
  'Доплата за пошиття, грн': 'Tailoring fee, UAH',
  'Ціна й дата такі, як бачив клієнт, тому замовлення одразу стане прийнятим.':
    'The price and date are what the client saw, so the order will be accepted at once.',
  'Ціна або дата інші, тому спершу має погодитися клієнт.': 'The price or date is different, so the client has to agree first.',
  'Прийняти замовлення': 'Accept the order',
  'Надіслати пропозицію': 'Send the offer',

  // web/features/tailoring/tailoring-form.tsx
  синій: 'blue',
  'Який це образ': 'What the look is',
  Мальвіна: 'Malvina',
  'Його побачать інші, коли костюм з’явиться в каталозі': 'Others will see it when the costume appears in the catalogue',
  'Не вибрано': 'Not chosen',
  'З чого він складається': 'What it consists of',
  Тканина: 'Fabric',
  'Колір: {0}': 'Colour: {0}',
  'Прибрати річ': 'Remove the piece',
  'Ваші мірки': 'Your measurements',
  'Коли потрібен': 'When you need it',
  'Можемо не встигнути: зараз костюм буде готовий приблизно {0}. Заявку можна надіслати, а майстер скаже, чи вийде раніше.':
    'We may not make it in time: right now the costume would be ready around {0}. You can still send the request, and the tailor will say whether it can be done sooner.',
  'Якщо замовити сьогодні, костюм буде готовий приблизно {0}.': 'If you order today, the costume will be ready around {0}.',
  'Для майстра': 'For the tailor',
  'Це бачите лише ви та працівники прокату': 'Only you and the shop staff can see this',
  'Фото-приклади, до {0}': 'Example photos, up to {0}',
  'Додати фото можна після входу. Заповнене збережеться.':
    'You can add photos after signing in. What you have filled in will be kept.',
  'Приблизна ціна': 'Approximate price',
  'Оренда, {0}': 'Rental, {0}',
  ', знижка {0}%': ', {0}% discount',
  'Решту вартості пошиття бере на себе прокат, тому після вашої оренди костюм лишається в нас. Якщо майстер змінить ціну або дату, ми спершу запитаємо вас.':
    'The shop covers the rest of the tailoring cost, so the costume stays with us after your rental. If the tailor changes the price or date, we will ask you first.',
  'Погоджуюся, що костюм з’явиться в каталозі для інших, а доплату за пошиття не повертають, щойно почали шити.':
    'I agree that the costume will appear in the catalogue for others and that the tailoring fee is not refunded once sewing has started.',
  'Надсилаємо…': 'Sending…',
  'Надіслати заявку': 'Send the request',
  'Увійти й замовити': 'Sign in and order',

  // web/shared/lib/use-page-title.ts
  'Alterwear: прокат костюмів': 'Alterwear: costume rental',

  // web/shared/ui/code-scanner.tsx
  'Код речі': 'Piece code',
  'Код із бирки': 'Code from the tag',
  'Закрити камеру': 'Close the camera',
  'Сканувати камерою': 'Scan with the camera',
  'Камера недоступна. Дозвольте її в браузері або введіть код із бирки.':
    'The camera is not available. Allow it in the browser or type the code from the tag.',
  'Наведіть камеру на етикетку. Речі додаються одна за одною.':
    'Point the camera at a label. Pieces are added one after another.',

  // web/shared/ui/loaded.tsx
  'Не завантажилось': 'Did not load',

  // web/shared/ui/pager.tsx
  Сторінки: 'Pages',
  Далі: 'Next',

  // web/shared/ui/search-box.tsx
  Знайти: 'Find',

  // web/widgets/showroom/costume-gallery.tsx
  'Вигляд костюма': 'View of the costume',
  'Фото {0}': 'Photo {0}',

  // web/widgets/showroom/costume-model.tsx
  "Об'ємна модель костюма. Стрілки вліво та вправо повертають її.":
    '3D model of the costume. The left and right arrow keys rotate it.',
  Наблизити: 'Zoom in',
  Віддалити: 'Zoom out',
  'Потягніть, щоб повернути': 'Drag to rotate',

  // web/widgets/showroom/models.ts
  'Оксамитовий плащ': 'Velvet cloak',
  'Венеційська маска': 'Venetian mask',
  Шабля: 'Sabre',
  'Бутафорська шабля': 'Prop sabre',
  Посох: 'Staff',
  Капелюх: 'Hat',
  'Гостроверхий капелюх': 'Pointed hat',
  чорний: 'black',
  'Трикутний капелюх': 'Tricorne hat',
  коричневий: 'brown',
  Сукня: 'Dress',
  'Королівська сукня': 'Royal dress',
  Корона: 'Crown',
  срібний: 'silver',
  Камзол: 'Doublet',
  'Піратський камзол': 'Pirate coat',
  червоний: 'red',
  Капюшон: 'Hood',
  'Кольчужний капюшон': 'Chainmail hood',
  Діадема: 'Tiara',
  'Лісова діадема': 'Forest tiara',
  'Сукня з бахромою': 'Fringed dress',
  'Пов’язка': 'Headband',
  'Пов’язка з пір’ям': 'Feather headband',

  // web/widgets/showroom/outfits/knight.ts
  сірий: 'grey',

  // packages/shared/account.ts

  // packages/shared/admin.ts
  '{0}: не довше {1} символів': '{0}: no longer than {1} characters',
  'Невідома картинка': 'Unknown picture',
  Ціна: 'Price',
  'Додайте хоча б одну обов’язкову річ': 'Add at least one required piece',
  'Річ додано двічі': 'The piece was added twice',
  'Невідома модель': 'Unknown model',
  Пояснення: 'Explanation',
  'Виберіть дві різні речі': 'Choose two different pieces',
  'Для однієї тривалості може бути лише одна знижка': 'There can be only one discount for each length',
  'Виберіть розмір': 'Choose a size',
  'Виберіть вид речі': 'Choose a type of piece',

  // packages/shared/automation.ts

  // packages/shared/availability.ts
  'Дата має бути у форматі РРРР-ММ-ДД': 'The date must be in the YYYY-MM-DD format',
  'Календар показує від 1 до 62 днів': 'The calendar shows from 1 to 62 days',

  // packages/shared/bookings.ts
  'Ця дата вже минула': 'This date has already passed',
  'Бронювати можна не далі ніж на {0} днів уперед': 'Bookings can be made no more than {0} days ahead',
  'Повернення не може бути раніше за видачу': 'The return cannot be before the pick-up',
  'Найкоротша оренда: {0} дн.': 'Shortest rental: {0} days',
  'Оренда триває не довше {0} днів': 'A rental lasts no longer than {0} days',
  'Для вибраних речей розмір і додаткові деталі не вказують': 'Size and extra details are not given for chosen pieces',

  // packages/shared/catalog.ts
  'Вкажіть обидві дати': 'Enter both dates',
  'Найбільша ціна менша за найменшу': 'The highest price is lower than the lowest',

  // packages/shared/client-requests.ts
  'Виберіть дату': 'Choose a date',
  'Виберіть річ': 'Choose a piece',

  // packages/shared/contacts.ts
  Львів: 'Lviv',
  'площа Ринок, 50': '50 Rynok Square',
  'Історичний центр, вхід з боку Ратуші. Найближча зупинка трамвая: «Площа Ринок».':
    'Historic centre, entrance from the Town Hall side. The nearest tram stop is “Ploshcha Rynok”.',
  'Понеділок – п’ятниця': 'Monday – Friday',
  Субота: 'Saturday',
  Неділя: 'Sunday',

  // packages/shared/customers.ts
  '{0}: ціле число сантиметрів': '{0}: a whole number of centimetres',

  // packages/shared/looks.ts
  'Кожну деталь можна вибрати один раз': 'Each detail can be chosen once',
  'Дайте образу назву': 'Give the outfit a name',
  'Не довше 60 символів': 'No longer than 60 characters',

  // packages/shared/matching.ts
  'Вкажіть дату видачі': 'Enter the pick-up date',
  'Вкажіть дату повернення': 'Enter the return date',
  'Бюджет має бути більшим за нуль': 'The budget must be more than zero',
  'Вкажіть розмір або мірки': 'Enter a size or measurements',

  // packages/shared/payments.ts
  'Перевірте речі за кодами': 'Check the pieces by their codes',
  'Місяць у форматі 2027-03': 'Month in the 2027-03 format',

  // packages/shared/rental.ts
  'За справну річ нічого не утримують': 'Nothing is kept for a piece in good condition',
  'Виберіть річ на заміну': 'Choose a replacement piece',

  // packages/shared/reviews.ts
  'Поставте оцінку': 'Give a rating',

  // packages/shared/rules.ts
  'Лише цілі числа': 'Whole numbers only',
  'Найдовша оренда коротша за найменшу': 'The longest rental is shorter than the shortest one',

  // packages/shared/tailoring.ts
  'Камзол або жакет': 'Doublet or jacket',
  Корсет: 'Corset',
  Сорочка: 'Shirt',
  Спідниця: 'Skirt',
  Штани: 'Trousers',
  'Головний убір': 'Headwear',
  Аксесуар: 'Accessory',
  бавовна: 'cotton',
  льон: 'linen',
  атлас: 'satin',
  оксамит: 'velvet',
  парча: 'brocade',
  зелений: 'green',
  смарагдовий: 'emerald',
  фіолетовий: 'purple',
  білий: 'white',
  'Виберіть тканину': 'Choose a fabric',
  'Виберіть колір': 'Choose a colour',
  'Невідоме фото': 'Unknown photo',
  'Опишіть образ хоча б одним реченням': 'Describe the look in at least one sentence',
  'Додайте хоча б одну річ': 'Add at least one piece',
  'Не більше {0} фото': 'No more than {0} photos',
  'Поясніть клієнтові причину': 'Explain the reason to the client',

  // api/auth/auth.guard.ts
  'Увійдіть, щоб продовжити': 'Sign in to continue',
  'Недостатньо прав': 'You do not have enough rights',

  // api/auth/token-verifier.ts
  'Вхід ще не налаштовано: на сервері немає SUPABASE_URL': 'Sign-in is not set up yet: SUPABASE_URL is missing on the server',
  'Сервіс входу не відповідає, спробуйте ще раз': 'The sign-in service is not responding, try again',

  // api/common/zod.ts
  'Перевірте введені дані': 'Check the data you entered',

  // api/db/seed-data.ts
  Маскарад: 'Masquerade',
  'Бали, маски й вечори, де ніхто не впізнає вас одразу.': 'Balls, masks and evenings where nobody recognises you straight away.',
  'Королівські двори, лицарі та козацька старшина.': 'Royal courts, knights and Cossack officers.',
  Фентезі: 'Fantasy',
  'Ельфи, чарівники й герої улюблених світів.': 'Elves, wizards and heroes of favourite worlds.',
  Гелловін: 'Halloween',
  'Вампіри, відьми та інші гості опівночі.': 'Vampires, witches and other midnight guests.',
  Ретро: 'Retro',
  'Джаз, смокінги й блиск двадцятих.': 'Jazz, tuxedos and the sparkle of the twenties.',
  Пригоди: 'Adventure',
  'Море, космос і все, що далі за обрій.': 'The sea, space and everything beyond the horizon.',
  'Плащ доміно': 'Domino cloak',
  'Лицарська туніка': 'Knight’s tunic',
  'Ельфійська сукня': 'Elven dress',
  'Мантія чарівника': 'Wizard’s robe',
  Смокінг: 'Tuxedo',
  'Сукня відьми': 'Witch’s dress',
  Скафандр: 'Spacesuit',
  'Шолом скафандра': 'Spacesuit helmet',
  Жупан: 'Zhupan coat',
  Шаровари: 'Sharovary trousers',
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей.':
    'Minimum rental: one day. The deposit is returned after the pieces are inspected.',
  'Прати й чистити костюм не потрібно, це робимо ми.': 'You do not need to wash or clean the costume, we do that.',
  'Королівська маскарадна сукня': 'Royal masquerade gown',
  'Бордова сукня з корсетом і широкою спідницею, корона та оксамитовий плащ. Для балу, де вас мають запам’ятати.':
    'A burgundy dress with a corset and a full skirt, a crown and a velvet cloak. For a ball where you want to be remembered.',
  'Капітан піратів': 'Pirate captain',
  'Синій камзол із великими ґудзиками та трикутний капелюх. Шаблю можна додати, вона бутафорська й безпечна.':
    'A blue coat with large buttons and a tricorne hat. You can add a sabre, it is a safe prop.',
  'Венеційське доміно': 'Venetian domino',
  'Довгий чорний плащ і розписана маска. Найпростіший спосіб лишитися невпізнаним на карнавалі.':
    'A long black cloak and a painted mask. The easiest way to stay unrecognised at a carnival.',
  'Лицар Круглого столу': 'Knight of the Round Table',
  'Туніка з гербом і кольчужний капюшон. Легший за справжній обладунок, тож у ньому можна танцювати.':
    'A tunic with a coat of arms and a chainmail hood. Lighter than real armour, so you can dance in it.',
  'Лісова ельфійка': 'Forest elf',
  'Зелена сукня з довгими рукавами та тонка діадема. Добре виглядає і на фотосесії в лісі, і на фестивалі.':
    'A green dress with long sleeves and a delicate tiara. Looks good both at a photo shoot in the woods and at a festival.',
  'Чарівник Північної вежі': 'Wizard of the North Tower',
  'Синя мантія із зорями та гостроверхий капелюх. Посох додається за бажанням.':
    'A blue robe with stars and a pointed hat. A staff can be added if you like.',
  'Леді двадцятих': 'Lady of the twenties',
  'Золотиста сукня з бахромою та пов’язка з пір’ям. Створена для чарльстону.':
    'A golden fringed dress and a feather headband. Made for the Charleston.',
  'Джентльмен у смокінгу': 'Gentleman in a tuxedo',
  'Класичний чорний смокінг із сорочкою та метеликом. З маскою перетворюється на вбрання для маскараду.':
    'A classic black tuxedo with a shirt and a bow tie. With a mask it becomes a masquerade outfit.',
  'Граф вампірів': 'Count of the vampires',
  'Смокінг і оксамитовий плащ із високим коміром. Ікла не входять у комплект.':
    'A tuxedo and a velvet cloak with a high collar. Fangs are not included.',
  'Відьма опівночі': 'Midnight witch',
  'Фіолетова сукня з нерівним подолом і гостроверхий капелюх. Є всі розміри від XS до XL.':
    'A purple dress with an uneven hem and a pointed hat. Available in all sizes from XS to XL.',
  'Космічна дослідниця': 'Space explorer',
  'Білий скафандр із нашивками та шолом із відкидним склом. Усередині є вентиляція.':
    'A white spacesuit with patches and a helmet with a flip-up visor. It is ventilated inside.',
  'Козацький старшина': 'Cossack officer',
  'Червоний жупан і сині шаровари за зразками XVII століття. Шаблю можна додати окремо.':
    'A red zhupan coat and blue sharovary trousers after 17th-century patterns. A sabre can be added separately.',
  'Срібло й золото в одному образі сперечаються': 'Silver and gold clash in one outfit',
  'Смарагдова сукня губиться поруч із бордовим': 'An emerald dress gets lost next to burgundy',
  'Лісовому образу не пасує королівський бордовий': 'Royal burgundy does not suit a forest look',

  // api/modules/admin/admin.service.ts
  '{0} грн': 'UAH {0}',
  'Додано костюм «{0}», {1} за добу': 'Costume “{0}” added, {1} per day',
  'ціна {0} → {1}': 'price {0} → {1}',
  'застава {0} → {1}': 'deposit {0} → {1}',
  'показано в каталозі': 'shown in the catalogue',
  'сховано з каталогу': 'hidden from the catalogue',
  'Змінено костюм «{0}»': 'Costume “{0}” changed',
  'Костюм із такою назвою вже є': 'There is already a costume with this name',
  'Тематику або вид речі щойно видалили. Оновіть сторінку.':
    'The theme or type of piece has just been deleted. Refresh the page.',
  'Такої тематики немає': 'There is no such theme',
  '{0} тематику «{1}»': '{0} the theme “{1}”',
  Додано: 'Added',
  Змінено: 'Changed',
  'Така тематика вже є': 'There is already such a theme',
  'Видалено тематику «{0}»': 'Theme “{0}” deleted',
  'Спершу приберіть цю тематику з костюмів': 'First remove this theme from the costumes',
  'Такого виду речей немає': 'There is no such type of piece',
  '{0} вид речей «{1}»': '{0} the type of piece “{1}”',
  'Такий вид речей уже є': 'There is already such a type of piece',
  'Видалено вид речей «{0}»': 'Type of piece “{0}” deleted',
  'Цей вид є в комплектах костюмів або на складі': 'This type is used in costume sets or in stock',
  'Таке правило вже є': 'There is already such a rule',
  'Додано правило сумісності: {0}': 'Matching rule added: {0}',
  'Видалено правило сумісності: {0}': 'Matching rule deleted: {0}',
  'від {0} діб {1}%': 'from {0} days {1}%',
  'Змінено знижки: {0}': 'Discounts changed: {0}',
  'без знижок': 'no discounts',
  'Додано річ {0}: {1}, {2}': 'Piece {0} added: {1}, {2}',
  'Річ із таким кодом уже є': 'There is already a piece with this code',
  'Такої речі немає': 'There is no such piece',
  ', ціна {0} → {1}': ', price {0} → {1}',
  'Змінено річ {0}{1}': 'Piece {0} changed{1}',
  'Власну роль може змінити лише інший адміністратор': 'Only another administrator can change your role',
  клієнт: 'client',
  менеджер: 'manager',
  адміністратор: 'administrator',
  '{0}: тепер {1}': '{0}: now {1}',

  // api/modules/admin/audit.ts
  'Бронь №{0}: {1}': 'Booking No. {0}: {1}',

  // api/modules/admin/images.controller.ts
  'Такого файлу немає': 'There is no such file',
  'Забагато фото за день. Спробуйте завтра.': 'Too many photos in one day. Try again tomorrow.',
  'Підходить лише 3D-модель у форматі GLB': 'Only a 3D model in the GLB format will do',
  'Підходять лише фото JPEG, PNG або WebP': 'Only JPEG, PNG or WebP photos will do',

  // api/modules/automation/automation.service.ts
  'Такого випадку немає': 'There is no such case',
  'Бронь №{0}: випадок закрито. {1} Рішення: {2}': 'Booking No. {0}: case closed. {1} Resolution: {2}',

  // api/modules/automation/exceptions.ts
  'передано працівнику. {0}': 'passed to staff. {0}',

  // api/modules/automation/workflow.service.ts
  'Скоро видача, а костюм ще не дошито': 'Pick-up is soon, and the costume is not finished yet',
  'Костюм не забрали до кінця строку оренди': 'The costume was not picked up before the end of the rental period',
  '{0}: клієнт не відповів на пропозицію заміни': '{0}: the client did not reply to the replacement offer',
  'Костюм не повернули вчасно': 'The costume was not returned on time',
  'Оренду продовжено': 'The rental has been extended',
  'Повторна спроба вдалася': 'The retry worked',
  'Автоматичне опрацювання не вдалося, система повторить спробу': 'Automatic processing failed, the system will try again',

  // api/modules/booking/booking.controller.ts
  'Потрібен заголовок Idempotency-Key у форматі UUID': 'An Idempotency-Key header in the UUID format is required',

  // api/modules/compatibility/replacements.ts
  'ще на чищенні': 'still being cleaned',
  'більше не здається': 'no longer for rent',
  'попередній клієнт вчасно не повернув': 'the previous client did not return it on time',
  'Цю річ щойно зайняли. Ми підберемо іншу.': 'This piece has just been taken. We will find another one.',
  'Річ замінено': 'The piece has been replaced',
  недоступна: 'not available',
  'Клієнт відмовився від заміни': 'The client declined the replacement',
  'Сумісної вільної речі такого ж розміру немає': 'There is no matching free piece of the same size',
  '{0} замінено на таку саму річ {1}': '{0} replaced with an identical piece {1}',
  'клієнтові запропоновано заміну: {0}, {1}': 'a replacement was offered to the client: {0}, {1}',
  'Річ такого ж розміру, сумісна й вільна': 'A piece of the same size, matching and free',

  // api/modules/customers/customers.service.ts
  'Акаунт видалено': 'The account has been deleted',
  'Акаунт працівника видаляє адміністратор': 'A staff account is deleted by an administrator',
  'Спершу завершіть або скасуйте активні бронювання': 'First complete or cancel your active bookings',

  // api/modules/inventory/availability.service.ts
  'Вільні речі не поєднуються між собою': 'The free pieces do not go together',
  'Розмір {0}': 'Size {0}',
  Вільно: 'Free',
  'Зайнято на ці дати': 'Taken on these dates',
  'Є в іншому кольорі: {0}': 'Available in another colour: {0}',
  'Без деталі «{0}»': 'Without “{0}”',
  '{0}: {1} замість {2}': '{0}: {1} instead of {2}',

  // api/modules/looks/looks.service.ts
  'Можна зберегти не більше {0} образів. Видаліть зайві.':
    'You can save no more than {0} outfits. Delete the ones you do not need.',

  // api/modules/notifications/messages.ts
  'Плата за скасування: {0}.': 'Cancellation fee: {0}.',
  'Бронь перевіряємо': 'We are checking the booking',
  '{0} Напишемо, щойно все буде готово.': '{0} We will write as soon as everything is ready.',
  '«{0}» закріплено за вами.': '“{0}” is reserved for you.',
  'Бронь підтверджено': 'Booking confirmed',
  '«{0}» чекатиме на вас {1}. Адреса: {2}.': '“{0}” will be waiting for you on {1}. Address: {2}.',
  'Бронь відхилено': 'Booking declined',
  '{0} Спробуйте інші дати або інший костюм.': '{0} Try other dates or another costume.',
  'Прокат не зможе видати «{0}».': 'The shop cannot issue “{0}”.',
  'Бронь скасовано': 'Booking cancelled',
  'Бронь костюма «{0}» скасовано.': 'The booking of the costume “{0}” has been cancelled.',
  'Костюм у вас': 'The costume is with you',
  'Гарного свята! «{0}» поверніть до {1}.': 'Have a great party! Please return “{0}” by {1}.',
  'Костюм повернено': 'The costume has been returned',
  'Застава до повернення: {0}. Розкажіть, як вам «{1}».': 'Deposit to be returned: {0}. Tell us how you liked “{1}”.',
  'Час резерву минув': 'The hold has expired',
  '«{0}» знову вільний для всіх. Його можна забронювати ще раз.': '“{0}” is free for everyone again. You can book it once more.',
  'Одну з речей костюма «{0}» пропонують замінити. Погодьтеся або відмовтеся.':
    'A replacement is offered for one of the pieces of the costume “{0}”. Accept or decline it.',
  'Радимо інший костюм': 'We suggest another costume',
  'Замість «{0}» на ваші дати вільний «{1}». Якщо він вам до душі, забронюйте його, а попередню бронь скасуйте.':
    '“{1}” is free on your dates instead of “{0}”. If you like it, book it and cancel the previous booking.',
  'Замінили річ на таку саму': 'We replaced a piece with an identical one',
  '{0} для «{1}»: видамо іншу, такого ж кольору й розміру.':
    '{0} for “{1}”: we will give you another one of the same colour and size.',
  'Потрібне ваше рішення': 'We need your decision',
  '«{0}» поверніть до {1}.{2}': 'Please return “{0}” by {1}.{2}',
  'Продовжити оренду не вийде': 'The rental cannot be extended',
  'Замінити річ не вийде': 'The piece cannot be replaced',
  'Прокат відхилив прохання щодо костюма «{0}».': 'The shop declined the request about the costume “{0}”.',
  'Нова заявка на пошиття': 'New tailoring request',
  '{0}, «{1}», потрібно {2}.': '{0}, “{1}”, needed on {2}.',
  'Майстер відповів на заявку': 'The tailor replied to your request',
  '«{0}»: пошиття {1}, видача {2}. Погодьтеся або відмовтеся.': '“{0}”: tailoring {1}, pick-up on {2}. Accept or decline.',
  'Пошиття прийнято': 'Tailoring accepted',
  '«{0}» буде готовий до {1}. Почнемо шити після передоплати {2}. Адреса: {3}.':
    '“{0}” will be ready by {1}. We will start sewing after the prepayment of {2}. Address: {3}.',
  'Почали шити': 'Sewing has started',
  '«{0}» уже в роботі.': '“{0}” is in progress.',
  'Запрошуємо на примірку': 'Please come for a fitting',
  '«{0}» можна приміряти. Адреса: {1}.': 'You can try on “{0}”. Address: {1}.',
  '«{0}» чекатиме на вас {1}.': '“{0}” will be waiting for you on {1}.',
  'Пошити костюм не вийде': 'The costume cannot be made',
  'Прокат не зможе пошити «{0}».': 'The shop cannot make “{0}”.',
  'Ваш костюм у каталозі': 'Your costume is in the catalogue',
  '«{0}», який пошили за вашим задумом, тепер можуть орендувати й інші.':
    '“{0}”, made to your idea, can now be rented by others too.',
  'Скоро свято': 'The party is soon',
  '{0} заберіть «{1}» у прокаті. Адреса: {2}.': '{0} pick up “{1}” at the shop. Address: {2}.',
  'Час повертати костюм': 'Time to return the costume',
  '«{0}» чекаємо до {1} включно. Адреса: {2}.': 'We expect “{0}” by {1} inclusive. Address: {2}.',
  'Ви запізнюєтеся з поверненням': 'You are late with the return',
  '«{0}» мали повернути {1}. Зв’яжіться з прокатом.': '“{0}” was due back on {1}. Please contact the shop.',

  // api/modules/notifications/notifications.job.ts
  'обробити події': 'process events',
  'надіслати листи': 'send emails',
  'надіслати нагадування': 'send reminders',

  // api/modules/rental/alternatives.service.ts
  'Цей костюм уже зайняли на дати броні': 'This costume has already been taken on the booking dates',
  'Бронь №{0}: запропоновано «{1}»': 'Booking No. {0}: “{1}” offered',
  'Інший костюм можна запропонувати лише до видачі': 'Another costume can only be offered before pick-up',

  // api/modules/rental/client-requests.service.ts
  'Попереднє прохання ще розглядає працівник': 'Staff are still considering the previous request',
  'Цю оренду вже не можна продовжити': 'This rental can no longer be extended',
  'До цієї дати продовжити не вийде: речі вже заброньовані':
    'It cannot be extended until this date: the pieces are already booked',
  'Усі речі комплекту вільні до нової дати': 'All pieces of the set are free until the new date',
  'оренду продовжено до {0}': 'rental extended until {0}',
  'Клієнт просить продовжити до {0}. {1}': 'The client asks to extend until {0}. {1}',
  'Замінити річ можна лише до видачі': 'A piece can only be replaced before pick-up',
  'Такої речі у броні немає': 'There is no such piece in the booking',
  'Цю річ щойно зайняли. Виберіть іншу.': 'This piece has just been taken. Choose another one.',
  'На прохання клієнта': 'At the client’s request',
  '{0} замінено на прохання клієнта: {1}, {2}': '{0} replaced at the client’s request: {1}, {2}',
  'Нова річ справна, вільна на весь строк і сумісна з комплектом':
    'The new piece is in good condition, free for the whole period and matches the set',
  'Клієнт погодився з новою ціною': 'The client agreed to the new price',
  'Клієнт просить іншу річ': 'The client asks for another piece',
  '{0}: клієнт просить заміну. {1}': '{0}: the client asks for a replacement. {1}',
  'Такого прохання немає': 'There is no such request',
  'Відкликати прохання може лише клієнт': 'Only the client can withdraw the request',
  'Рішення приймає менеджер': 'The manager makes the decision',
  'На це прохання вже відповіли': 'This request has already been answered',
  'Запропонуйте клієнту конкретну річ на заміну': 'Offer the client a specific replacement piece',
  'Клієнт відкликав прохання': 'The client withdrew the request',
  'Працівник відповів на прохання': 'Staff answered the request',
  продовження: 'extension',
  заміну: 'replacement',
  'Бронь №{0}: {1}{2}': 'Booking No. {0}: {1}{2}',
  'Речі вже заброньовані на ці дні. Відхиліть прохання або домовтеся про іншу дату.':
    'The pieces are already booked for these days. Decline the request or agree on another date.',

  // api/modules/rental/manager.queries.ts
  справна: 'in good condition',
  списана: 'written off',
  'Річ {0}: {1}': 'Piece {0}: {1}',

  // api/modules/rental/payments.ts
  готівка: 'cash',
  картка: 'card',
  'прийнято оплату оренди': 'rental payment received',
  'повернуто оплату оренди': 'rental payment refunded',
  'прийнято заставу': 'deposit received',
  'повернуто заставу': 'deposit returned',
  'Бронь №{0}: {1} {2}, {3}': 'Booking No. {0}: {1} {2}, {3}',

  // api/modules/rental/rental.service.ts
  'Видати можна лише підтверджену бронь': 'Only a confirmed booking can be issued',
  'Строк оренди ще не почався': 'The rental period has not started yet',
  'Строк оренди вже минув': 'The rental period is already over',
  'Костюм ще шиється. Спершу позначте, що він готовий.': 'The costume is still being made. First mark it as ready.',
  'Цих речей немає або вони несправні: {0}. Запропонуйте клієнту заміну.':
    'These pieces are missing or faulty: {0}. Offer the client a replacement.',
  'Повернути можна лише виданий костюм': 'Only an issued costume can be returned',
  'Зазначте стан кожної речі комплекту': 'Give the condition of every piece in the set',
  'Сума за оренду щойно змінилася. Перевірте її та прийміть костюм ще раз.':
    'The rental amount has just changed. Check it and accept the costume again.',
  'Костюм повернули вчасно': 'The costume was returned on time',
  'Бронь №{0}: {1}, {2}, {3}': 'Booking No. {0}: {1}, {2}, {3}',
  'пошкоджено, у ремонті': 'damaged, under repair',
  'втрачено, списано': 'lost, written off',
  'Утримано {0}': '{0} kept',
  'За цю бронь уже розрахувалися': 'This booking has already been settled',
  'Замінити можна лише на річ того самого виду': 'It can only be replaced with a piece of the same type',
  'Цю річ уже зайняли на дати броні': 'This piece has already been taken on the booking dates',
  'Запропоновано заміну': 'Replacement offered',
  'Бронь №{0}: запропоновано заміну. {1}': 'Booking No. {0}: replacement offered. {1}',
  'Такої пропозиції немає': 'There is no such offer',
  'Відкликати пропозицію може лише менеджер': 'Only a manager can withdraw the offer',
  'Рішення про заміну приймає клієнт': 'The client decides about the replacement',
  'Ця пропозиція вже не діє': 'This offer is no longer valid',
  '{0}: клієнт відмовився від заміни': '{0}: the client declined the replacement',

  // api/modules/reviews/reviews.service.ts
  'Відгук можна залишити після повернення костюма': 'You can leave a review after returning the costume',
  'Такого відгуку немає': 'There is no such review',
  'Відгук опубліковано': 'Review published',
  'Відгук приховано': 'Review hidden',
  '{0}, бронь №{1}': '{0}, booking No. {1}',

  // api/modules/rules/rules.service.ts
  автопідтвердження: 'automatic confirmation',
  'резерв, хв': 'hold, min',
  'резервів на клієнта': 'holds per client',
  'найменший строк, діб': 'shortest period, days',
  'найбільший строк, діб': 'longest period, days',
  'бронювання наперед, днів': 'booking ahead, days',
  'підготовка, днів': 'preparation, days',
  'чищення, днів': 'cleaning, days',
  'безкоштовне скасування, днів до видачі': 'free cancellation, days before pick-up',
  'пізнє скасування, %': 'late cancellation, %',
  'закривати незабрані': 'close bookings not picked up',
  автопродовження: 'automatic extension',
  'автопродовження, до діб': 'automatic extension, up to days',
  автозаміна: 'automatic replacement',
  'дорожча заміна, до %': 'more expensive replacement, up to %',
  'шукати заміну, за днів': 'look for a replacement, days before',
  'відповідь на заміну, год': 'reply about a replacement, h',
  'доба запізнення, %': 'a day late, %',
  'пошиття, днів': 'tailoring, days',
  'замовлень на пошиття одночасно': 'tailoring orders at a time',
  'частка клієнта в пошитті, %': 'client’s share of tailoring, %',
  'доба оренди від вартості пошиття, %': 'rental per day from the tailoring cost, %',
  'застава від вартості пошиття, %': 'deposit from the tailoring cost, %',
  'чекати на передоплату, днів': 'wait for the prepayment, days',
  так: 'yes',
  ні: 'no',
  'Змінено правила прокату. {0}': 'Rental rules changed. {0}',

  // api/modules/tailoring/cancelled-booking.ts
  '(скасовано, №{0})': '(cancelled, No. {0})',

  // api/modules/tailoring/tailoring.service.ts
  'На сьогодні пошити костюм не встигнемо': 'We cannot make a costume for today',
  'У вас уже є кілька заявок на розгляді. Дочекайтеся відповіді або скасуйте одну з них.':
    'You already have several requests under review. Wait for a reply or cancel one of them.',
  'Такої заявки немає': 'There is no such request',
  'Видача має бути щонайменше завтра': 'Pick-up must be tomorrow at the earliest',
  'Пошиття №{0} «{1}»: {2}': 'Tailoring No. {0} “{1}”: {2}',
  прийнято: 'accepted',
  'запропоновано іншу ціну або дату': 'a different price or date offered',
  'Пошиття №{0} «{1}»: відмовлено. {2}': 'Tailoring No. {0} “{1}”: declined. {2}',
  'Замовлення вже прийнято. Скасуйте бронь костюма.': 'The order has already been accepted. Cancel the costume booking.',
  'Дата з пропозиції вже минула': 'The date in the offer has already passed',
  'Пошиття №{0} «{1}»: почали шити': 'Tailoring No. {0} “{1}”: sewing started',
  готово: 'ready',
  'запрошено на примірку': 'invited to a fitting',
  'Пошиття не оплатили вчасно': 'The tailoring was not paid for on time',
  'Костюм «{0}», пошитий на замовлення, показано в каталозі': 'The made-to-order costume “{0}” is shown in the catalogue',
  'Костюм із такою назвою вже є. Придумайте іншу.': 'There is already a costume with this name. Think of another one.',
  'Фото не знайдено. Завантажте його ще раз.': 'The photo was not found. Upload it again.',
  'Стан замовлення вже змінився. Оновіть сторінку.': 'The order status has already changed. Refresh the page.',

  // api/modules/booking/application/booking.service.ts
  'Цей ключ запиту вже використано для іншої броні': 'This request key has already been used for another booking',
  'Одночасно можна мати не більше {0} резервів. Підтвердьте або скасуйте один із них.':
    'You can have no more than {0} holds at a time. Confirm or cancel one of them.',
  'Комплект щойно зайняли на ці дати': 'The set has just been taken on these dates',
  'Час резерву минув. Забронюйте костюм ще раз.': 'The hold has expired. Book the costume again.',
  'Для цієї броні така дія недоступна': 'This action is not available for this booking',
  зайнята: 'taken',
  'підтверджено автоматично': 'confirmed automatically',
  'Підтвердити бронь не вийшло': 'The booking could not be confirmed',
  'час резерву минув, речі знову вільні': 'the hold has expired, the pieces are free again',
  'Строк оренди минув': 'The rental period is over',
  'закрито автоматично': 'closed automatically',
  'Такої додаткової деталі в комплекті немає': 'There is no such extra detail in the set',
  'Ці речі не складають комплект костюма': 'These pieces do not make up the costume set',

  // api/modules/booking/infrastructure/postgres-booking.store.ts
  'Статус броні змінився': 'The booking status has changed',

  // api/modules/looks/domain/compose-look.ts
  '{0}: немає у вашому розмірі': '{0}: not available in your size',
  '{0}: зайнято на ці дати': '{0}: taken on these dates',

  // api/modules/matching/domain/fit.ts
  'може тиснути': 'may be tight',
  'може бути вільно': 'may be loose',
  'може тягнути': 'may pull',
  'буде коротким': 'will be short',
  'буде довгим': 'will be long',
  '{0} на {1} см {2}': '{0} by {1} cm {2}',
  'більше за розмір: {0}': 'over the size: {0}',
  'менше за розмір: {0}': 'under the size: {0}',

  // api/modules/matching/domain/match-costume.ts
  груди: 'chest',
  талія: 'waist',
  стегна: 'hips',
  зріст: 'height',
  'Усі речі вільні на ваші дати': 'All pieces are free on your dates',
  'Розмір відповідає вашим міркам': 'The size matches your measurements',
  'Є ваш розмір {0}': 'Your size {0} is available',
  'Відповідає вибраній темі': 'Matches the chosen theme',
  'Інша тема: {0}': 'Another theme: {0}',
  'Колір «{0}»: {1}': 'Colour “{0}”: {1}',
  'Немає речей кольору «{0}»': 'There are no “{0}” pieces',
  'Додано деталі: {0}': 'Details added: {0}',
  'Рівно у ваш бюджет': 'Exactly your budget',
  'У межах бюджету, лишається {0}': 'Within the budget, {0} left',
  'Дорожче за бюджет на {0}': 'Over the budget by {0}',
  більше: 'more',
  менше: 'less',
  'Розмір {0} трохи не за мірками: {1}': 'Size {0} is slightly off your measurements: {1}',

  // api/modules/rules/domain/policies.ts
  'Дати відповідають правилам прокату': 'The dates follow the rental rules',
  'Комплект повний': 'The set is complete',
  'Бракує деталей: {0}': 'Details missing: {0}',
  'Кожна річ справна й вільна на весь строк': 'Every piece is in good condition and free for the whole period',
  'Речі поєднуються між собою': 'The pieces go together',
  'Вартість розраховано й зафіксовано': 'The price has been calculated and fixed',
  'Вартість оренди дорівнює нулю': 'The rental price is zero',
  'Автоматичне підтвердження ввімкнено': 'Automatic confirmation is on',
  'Автоматичне підтвердження вимкнено': 'Automatic confirmation is off',
  'Автоматичне продовження ввімкнено': 'Automatic extension is on',
  'Автоматичне продовження вимкнено': 'Automatic extension is off',
  'Продовження в межах дозволеного': 'The extension is within the limit',
  'Просять ще {0} дн., а автоматично можна {1}': '{0} more days requested, {1} allowed automatically',
  'Автоматичну заміну ввімкнено': 'Automatic replacement is on',
  'Автоматичну заміну вимкнено': 'Automatic replacement is off',
  'Різниця в ціні в межах дозволеного': 'The price difference is within the limit',
  'Заміна дорожча більш ніж на {0}% від ціни броні': 'The replacement costs over {0}% more than the booking price',

  // манекен
  "Об'ємна модель костюма": '3D model of the costume',
  'Манекен у вибраних речах': 'Mannequin wearing the chosen pieces',
  'Цей браузер не показує 3D, але річ за річчю образ можна скласти нижче.':
    'This browser cannot show 3D, but you can still put the look together piece by piece below.',
  'Одягаємо манекен…': 'Dressing the mannequin…',
  '{0}. Стрілки вліво та вправо повертають модель.': '{0}. Use the left and right arrow keys to turn it.',
  'Манекен показує задум. Точний крій залежить від опису, фото й примірки.':
    'The mannequin shows the idea. The exact cut depends on the description, photos and fitting.',
  'Елементи костюма': 'Costume pieces',
  'Торкніться елемента, щоб одягнути його на манекен або зняти.': 'Tap a piece to put it on the mannequin or take it off.',
  'Прибрати: {0}': 'Remove: {0}',
  Фасон: 'Style',
  'Одягніть манекен': 'Dress the mannequin',
  Взуття: 'Footwear',
  Перука: 'Wig',
  'довге волосся': 'long hair',
  'каре з чубчиком': 'bob with a fringe',
  локони: 'ringlets',
  'дві коси': 'two braids',
  'висока зачіска': 'updo',
  рожевий: 'pink',
  мідний: 'copper',
  блакитний: 'light blue',
  жовтий: 'yellow',
  помаранчевий: 'orange',
  кремовий: 'cream',
  'пишна до підлоги': 'full, floor-length',
  'вузька до підлоги': 'slim, floor-length',
  'коротка пишна': 'short and full',
  'розстебнутий камзол': 'open frock coat',
  'застебнутий жупан': 'buttoned Cossack coat',
  'короткий жакет': 'short jacket',
  'на шнурівці': 'laced',
  'з коміром-стійкою': 'with a stand-up collar',
  'з мереживним жабо': 'with a lace jabot',
  прямі: 'straight',
  шаровари: 'wide Cossack trousers',
  'на плечах': 'on the shoulders',
  'з каптуром': 'hooded',
  корона: 'crown',
  діадема: 'diadem',
  'трикутний капелюх': 'tricorn hat',
  'гостроверхий капелюх': 'pointed hat',
  'високі чоботи': 'tall boots',
  'чоботи із загнутими носками': 'boots with curled toes',
  черевики: 'shoes',
  венеційська: 'Venetian',
  пояс: 'belt',
  намисто: 'necklace',
  рукавички: 'gloves',
  шабля: 'sabre',
  посох: 'staff',
  'Спробуйте інший колір, дати, розмір або коротший запит.': 'Try another colour, other dates, another size or a shorter query.',
  Кольори: 'Colours',
  'будь-яка': 'any',
  'до {0}': 'up to {0}',
  'не вибрано': 'not chosen',
  Відтінок: 'Shade',
  'Від білого до чорного': 'From white to black',
  'Показуємо костюми, де є колір:': 'Showing costumes that come in:',
  'Точно такого в прокаті немає. Найсхожіше:': 'We have no exact match. The closest is:',
  'Будь-який колір': 'Any colour',
  'Торкніться будь-якого відтінку, і ми знайдемо найближчі.': 'Touch any shade and we will find the closest ones.',
  'Виберіть колір на палітрі': 'Choose a colour on the palette',
  'Є фото костюма?': 'Have a photo of the costume?',
  'Якщо ви просите одягнути манекен за фото, це фото отримує сервіс розпізнавання Groq у США. Ми передаємо лише саме зображення, без вашого імені й пошти, і в себе його не зберігаємо. Groq може зберігати передане до 30 днів, щоб виявляти зловживання та збої.':
    'If you ask us to dress the mannequin from a photo, the recognition service Groq in the USA receives that photo. We send only the image, without your name or email, and do not store it ourselves. Groq may keep what we send for up to 30 days to detect abuse and failures.',
  'Додайте його, і ми одягнемо манекен у схожі речі. Потім усе можна змінити вручну.':
    'Add it and we will dress the mannequin in similar pieces. You can change everything by hand afterwards.',
  'Щоб розпізнати одяг, ми передаємо фото сервісу Groq у США. У себе ми його не зберігаємо. Краще виберіть знімок, де не видно облич.':
    'To recognise the clothes we send the photo to Groq, a service in the USA. We do not store it ourselves. It is better to choose a picture without faces.',
  Докладніше: 'Learn more',
  'Розглядаємо фото…': 'Looking at the photo…',
  'Одягнути за фото': 'Dress from a photo',
  ', щоб додати фото. Заповнене збережеться.': ' to add a photo. What you have filled in will be kept.',
  'Готово, перевірте речі на манекені.': 'Done, please check the pieces on the mannequin.',
  'Повернути, як було': 'Undo',
  'Розпізнавання фото зараз недоступне. Одягніть манекен вручну або спробуйте пізніше.':
    'Photo recognition is unavailable right now. Dress the mannequin by hand or try again later.',
  'Розпізнавання фото зараз недоступне': 'Photo recognition is unavailable right now',
  'Розпізнавання фото вимкнено': 'Photo recognition is turned off',
  'Не видно одягу. Спробуйте інше фото, де костюм видно повністю.':
    'We cannot see any clothes. Try another photo that shows the whole costume.',
  'Глибокі червоні': 'Deep reds',
  'Золото й бурштин': 'Gold and amber',
  'Смарагд і ліс': 'Emerald and forest',
  'Море й ніч': 'Sea and night',
  'Фіалки й тіні': 'Violets and shadows',
  'Срібло й перли': 'Silver and pearls',
  'Скільки платити': 'What you pay',
  'Суми попередні, доки ціну не погоджено.': 'These amounts are estimates until the price is agreed.',
  'Передоплата за пошиття': 'Tailoring prepayment',
  Сплачено: 'Paid',
  'Щоб ми почали шити': 'So we can start sewing',
  'До сплати, коли забираєте костюм': 'Due when you pick up the costume',
  Усього: 'Total',
  'З них повернемо {0} застави': 'Of which we return the {0} deposit',
  'Виберіть дати, і ми порахуємо, скільки сплатити при отриманні.': 'Choose dates and we will work out what is due at pick-up.',
  'Шиємо для вас': 'Being made for you',
  'Виберіть фасон': 'Choose a style',
  'Не більше {0} речей': 'No more than {0} pieces',
  'Знімайте мірки м’якою стрічкою. Їх бачите лише ви та працівники прокату.':
    'Take measurements with a soft tape. Only you and the rental staff can see them.',
  'Чиї мірки': 'Whose measurements',
  Мої: 'Mine',
  Дитини: 'My child’s',
  'До 15 років включно. Ім’я та вік дитини не потрібні, вистачить чотирьох чисел.':
    'Up to and including age 15. We do not need the child’s name or age, four numbers are enough.',
  'Для дитини, зріст {0}–{1} см': 'For a child, height {0}–{1} cm',
  'Розміри: {0} та дитячі': 'Sizes: {0} and children’s',
  Вік: 'Age',
  'Обирайте за зростом, вік лише для орієнтиру. Від 16 років діє доросла таблиця.':
    'Choose by height, the age is only a guide. From age 16 the adult chart applies.',
  'Для кого': 'Who it is for',
  'Для кого костюм': 'Who is the costume for',
  'Для дорослого': 'For an adult',
  'Для дитини': 'For a child',
  'Цей костюм лише для дитини.': 'This costume is for children only.',
  'Цей костюм лише для дорослого.': 'This costume is for adults only.',
  'Від цього залежать розміри, ціна й вільні дати.': 'Sizes, price and free dates depend on this.',
  Дорослому: 'Adult',
  Дитині: 'Child',
  'Спершу виберіть, для кого костюм: сітка розмірів у дорослих і дітей різна.':
    'First choose who the costume is for: adults and children have different size charts.',
  'Розмір дитини': 'Your child’s size',
  'Вкажіть мірки дитини': 'Enter your child’s measurements',
  'Мірки дитини': 'Child’s measurements',
  'Для дітей до 15 років включно. Ім’я та вік дитини не потрібні.':
    'For children up to and including age 15. We do not need the child’s name or age.',
  'Дитяча королівська сукня': 'Children’s royal gown',
  'Дитяча корона': 'Children’s crown',
  'Дитячий оксамитовий плащ': 'Children’s velvet cloak',
  'Дитяча карнавальна маска': 'Children’s carnival mask',
  'Дитячий піратський камзол': 'Children’s pirate coat',
  'Дитячий трикутний капелюх': 'Children’s tricorn hat',
  'М’яка шабля': 'Soft sabre',
  'М’який капюшон лицаря': 'Soft knight’s hood',
  'Дитяча лісова діадема': 'Children’s forest diadem',
  'Дитячий гостроверхий капелюх': 'Children’s pointed hat',
  'Легкий посох': 'Light staff',
  'Дитяча сукня з бахромою': 'Children’s fringed dress',
  'Дитяча пов’язка з пір’ям': 'Children’s feather headband',
  '0–3 міс.': '0–3 months',
  '4–11 міс.': '4–11 months',
  '12–23 міс.': '12–23 months',
  '2–3 роки': '2–3 years',
  '4–5 років': '4–5 years',
  '6–7 років': '6–7 years',
  '8–9 років': '8–9 years',
  '10–11 років': '10–11 years',
  '12–13 років': '12–13 years',
  '14–15 років': '14–15 years',
  'Корсетів для дітей не шиємо': 'We do not make corsets for children',
  'Дитячий плащ доміно': 'Children’s domino cloak',
  'Дитяча лицарська туніка': 'Children’s knight tunic',
  'Дитяча ельфійська сукня': 'Children’s elven dress',
  'Дитяча мантія чарівника': 'Children’s wizard robe',
  'Дитячий смокінг': 'Children’s tuxedo',
  'Дитяча сукня відьми': 'Children’s witch dress',
  'Дитячий скафандр': 'Children’s spacesuit',
  'Легкий шолом скафандра': 'Light spacesuit helmet',
  'Дитячий жупан': 'Children’s zhupan',
  'Дитячі шаровари': 'Children’s sharovary trousers',
  'Бордова сукня із закритим верхом і пишною спідницею, легка корона та плащ. Для маленьких королев на балу чи ранку.':
    'A burgundy gown with a closed top and a full skirt, a light crown and a cloak. For little queens at a ball or a school party.',
  'Синій камзол із великими ґудзиками та трикутний капелюх. М’яку шаблю можна додати, нею не вколешся.':
    'A blue coat with big buttons and a tricorn hat. You can add a soft sabre that cannot hurt anyone.',
  'Довгий чорний плащ і маска з широкими прорізами для очей. Вдягається за хвилину.':
    'A long black cloak and a mask with wide eye openings. Goes on in a minute.',
  'Туніка з гербом і м’який капюшон, схожий на кольчугу. Нічого важкого, тож можна бігати.':
    'A tunic with a coat of arms and a soft hood that looks like chain mail. Nothing heavy, so it is fine to run around.',
  'Зелена сукня з довгими рукавами та м’яка діадема. Для казкових свят і фото в лісі.':
    'A green dress with long sleeves and a soft diadem. For fairy-tale parties and photos in the woods.',
  'Синя мантія із зорями та гостроверхий капелюх. Легкий посох додається за бажанням.':
    'A blue robe with stars and a pointed hat. A light staff is optional.',
  'Золотиста сукня з бахромою поверх закритої блузи та пов’язка з пір’ям. У ній усе блищить під час танцю.':
    'A golden fringed dress over a closed blouse and a feather headband. Everything sparkles when you dance.',
  'Чорний смокінг із сорочкою та метеликом на гумці. Для свят, виступів і весіль.':
    'A black tuxedo with a shirt and an elastic bow tie. For parties, performances and weddings.',
  'Смокінг і плащ із високим коміром. Страшно рівно настільки, щоб було весело.':
    'A tuxedo and a cloak with a high collar. Just scary enough to be fun.',
  'Фіолетова сукня з нерівним подолом і гостроверхий капелюх. Для Гелловіну й шкільних вистав.':
    'A purple dress with a ragged hem and a pointed hat. For Halloween and school plays.',
  'Білий скафандр із нашивками та легкий шолом із відкидним склом. Усередині не спекотно.':
    'A white spacesuit with patches and a light helmet with a flip-up visor. It does not get hot inside.',
  'Червоний жупан і сині шаровари за зразками XVII століття. М’яку шаблю можна додати окремо.':
    'A red zhupan and blue sharovary trousers in the 17th-century style. A soft sabre can be added separately.',
  'У костюмі є дрібні деталі, тому дітей до трьох років не лишайте в ньому без нагляду.':
    'The costume has small parts, so do not leave children under three in it unattended.',
  '{0} (для дітей)': '{0} (for children)',
  'Мінімальний строк оренди: одна доба.': 'Minimum rental: one day.',
  'Заставу повертаємо після огляду речей.': 'The deposit is returned after the pieces are inspected.',
  'Дитячий костюм «{0}»': 'Children’s costume “{0}”',

  // api/db/seed-seasonal.ts
  Тваринки: 'Animals',
  'Лисиці, вовки, зайці й леви з пухнастими хвостами.': 'Foxes, wolves, hares and lions with fluffy tails.',
  'Різдво й Новий рік': 'Christmas and New Year',
  'Санта, ельфи, янголи та ялинка, яка ходить.': 'Santa, elves, angels and a walking Christmas tree.',
  Вертеп: 'Nativity play',
  'Марія, Йосип, царі, пастушки та звіздар із зіркою.': 'Mary, Joseph, kings, shepherds and a star bearer.',
  Великдень: 'Easter',
  'Кролик із крашанками, курчатко й писанка.': 'A bunny with painted eggs, a chick and a pysanka.',
  'Казки й мультфільми': 'Fairy tales and cartoons',
  'Мальвіна, Буратіно та інші знайомі з дитинства герої.': 'Malvina, Buratino and other childhood favourites.',
  'Плюшевий комбінезон лиса': 'Plush fox jumpsuit',
  'Дитячий комбінезон лиса': 'Children’s fox jumpsuit',
  'Плюшева сукня лисички': 'Plush fox dress',
  'Дитяча сукня лисички': 'Children’s fox dress',
  'Лисяча шапка з вушками': 'Fox hat with ears',
  'Дитяча лисяча шапка': 'Children’s fox hat',
  'Плюшевий комбінезон вовка': 'Plush wolf jumpsuit',
  'Дитячий комбінезон вовка': 'Children’s wolf jumpsuit',
  'Плюшева сукня вовчиці': 'Plush wolf dress',
  'Дитяча сукня вовчиці': 'Children’s wolf dress',
  'Вовча шапка з вушками': 'Wolf hat with ears',
  'Дитяча вовча шапка': 'Children’s wolf hat',
  'Плюшевий комбінезон зайчика': 'Plush hare jumpsuit',
  'Дитячий комбінезон зайчика': 'Children’s hare jumpsuit',
  'Плюшева сукня зайчихи': 'Plush hare dress',
  'Дитяча сукня зайчихи': 'Children’s hare dress',
  'Заяча шапка з вушками': 'Hare hat with ears',
  'Дитяча заяча шапка': 'Children’s hare hat',
  'Плюшевий комбінезон ведмедя': 'Plush bear jumpsuit',
  'Дитячий комбінезон ведмедя': 'Children’s bear jumpsuit',
  'Плюшева сукня ведмедиці': 'Plush bear dress',
  'Дитяча сукня ведмедиці': 'Children’s bear dress',
  'Ведмежа шапка з вушками': 'Bear hat with ears',
  'Дитяча ведмежа шапка': 'Children’s bear hat',
  'Плюшевий комбінезон кота': 'Plush cat jumpsuit',
  'Дитячий комбінезон кота': 'Children’s cat jumpsuit',
  'Плюшева сукня кішечки': 'Plush cat dress',
  'Дитяча сукня кішечки': 'Children’s cat dress',
  'Котяча шапка з вушками': 'Cat hat with ears',
  'Дитяча котяча шапка': 'Children’s cat hat',
  'Плюшевий комбінезон лева': 'Plush lion jumpsuit',
  'Дитячий комбінезон лева': 'Children’s lion jumpsuit',
  'Плюшева сукня левиці': 'Plush lion dress',
  'Дитяча сукня левиці': 'Children’s lion dress',
  'Левова шапка з вушками': 'Lion hat with ears',
  'Дитяча левова шапка': 'Children’s lion hat',
  'Сукня-зірка з обручем': 'Star dress with a headband',
  'Дитяча сукня-зірка': 'Children’s star dress',
  'Туніка янгола': 'Angel tunic',
  'Дитяча туніка янгола': 'Children’s angel tunic',
  'Крила з пір’я': 'Feather wings',
  'Легкі крила янгола': 'Light angel wings',
  Німб: 'Halo',
  'Дитячий німб': 'Children’s halo',
  'Костюм Санта-Клауса': 'Santa Claus suit',
  'Дитячий костюм Санта-Клауса': 'Children’s Santa suit',
  'Ковпак Санта-Клауса': 'Santa hat',
  'Дитячий ковпак Санта-Клауса': 'Children’s Santa hat',
  'Біла борода': 'White beard',
  'Дитяча біла борода': 'Children’s white beard',
  'Костюм ельфа Санти': 'Santa’s elf suit',
  'Дитячий костюм ельфа Санти': 'Children’s Santa’s elf suit',
  'Ковпак ельфа з дзвіночком': 'Elf hat with a bell',
  'Дитячий ковпак ельфа': 'Children’s elf hat',
  'Костюм ялинки з кульками': 'Christmas tree costume with baubles',
  'Дитячий костюм ялинки': 'Children’s Christmas tree costume',
  'Зірка на верхівку': 'Tree-top star',
  'Дитяча зірка на верхівку': 'Children’s tree-top star',
  'Сукня Марії': 'Mary’s dress',
  'Дитяча сукня Марії': 'Children’s Mary dress',
  'Блакитне покривало': 'Blue veil',
  'Дитяче блакитне покривало': 'Children’s blue veil',
  'Туніка Йосипа': 'Joseph’s tunic',
  'Дитяча туніка Йосипа': 'Children’s Joseph tunic',
  'Хустка зі шнуром і борода': 'Headscarf with a cord and a beard',
  'Дитяча хустка Йосипа з бородою': 'Children’s Joseph headscarf with a beard',
  'Дорожня палиця': 'Walking staff',
  'Легка дорожня палиця': 'Light walking staff',
  'Парчева туніка царя': 'Brocade king’s tunic',
  'Дитяча туніка царя': 'Children’s king tunic',
  'Мантія з горностаєм': 'Ermine-trimmed mantle',
  'Дитяча мантія царя': 'Children’s king mantle',
  'Корона царя': 'King’s crown',
  'Легка корона царя': 'Light king’s crown',
  'Скринька з дарами': 'Gift chest',
  'Дитяча скринька з дарами': 'Children’s gift chest',
  'Вишита сорочка зі штанами': 'Embroidered shirt with trousers',
  'Дитяча вишита сорочка зі штанами': 'Children’s embroidered shirt with trousers',
  'Кептар на овчині': 'Sheepskin vest',
  'Дитячий кептар': 'Children’s sheepskin vest',
  'Капелюх пастуха': 'Shepherd’s hat',
  'Дитячий капелюх пастуха': 'Children’s shepherd hat',
  Ґирлиґа: 'Shepherd’s crook',
  'Легка ґирлиґа': 'Light shepherd’s crook',
  'Вишиванка з червоним поясом': 'Vyshyvanka with a red sash',
  'Дитяча вишиванка з поясом': 'Children’s vyshyvanka with a sash',
  'Святкові шаровари': 'Festive sharovary trousers',
  'Дитячі святкові шаровари': 'Children’s festive sharovary trousers',
  'Смушева шапка': 'Lambskin hat',
  'Дитяча смушева шапка': 'Children’s lambskin hat',
  'Різдвяна зірка на палиці': 'Carol star on a pole',
  'Легка різдвяна зірка': 'Light carol star',
  'Костюм великоднього кролика': 'Easter bunny suit',
  'Дитячий костюм великоднього кролика': 'Children’s Easter bunny suit',
  'Жилетка з метеликом': 'Waistcoat with a bow tie',
  'Дитяча жилетка з метеликом': 'Children’s waistcoat with a bow tie',
  'Кошик із крашанками': 'Basket of painted eggs',
  'Дитячий кошик із крашанками': 'Children’s basket of painted eggs',
  'Костюм курчатка': 'Chick costume',
  'Дитячий костюм курчатка': 'Children’s chick costume',
  'Костюм писанки': 'Pysanka costume',
  'Дитячий костюм писанки': 'Children’s pysanka costume',
  'Вінок зі стрічками': 'Flower wreath with ribbons',
  'Дитячий вінок зі стрічками': 'Children’s wreath with ribbons',
  'Лялькова сукня з панталонами': 'Doll dress with pantaloons',
  'Дитяча лялькова сукня': 'Children’s doll dress',
  'Блакитна перука з бантом': 'Blue wig with a bow',
  'Дитяча блакитна перука з бантом': 'Children’s blue wig with a bow',
  'Костюм Буратіно з носом': 'Buratino suit with a nose',
  'Дитячий костюм Буратіно': 'Children’s Buratino suit',
  'Смугастий ковпак': 'Striped cap',
  'Дитячий смугастий ковпак': 'Children’s striped cap',
  'Золотий ключик': 'Golden key',
  'Легкий золотий ключик': 'Light golden key',
  'Червоний плащик із каптуром': 'Red hooded cape',
  'Дитячий червоний плащик': 'Children’s red cape',
  'Спідниця, блуза й жилетка': 'Skirt, blouse and bodice',
  'Дитяча спідниця з блузою': 'Children’s skirt and blouse',
  'Кошик із пиріжками': 'Basket of pies',
  'Дитячий кошик із пиріжками': 'Children’s basket of pies',
  'Бальна сукня Попелюшки': 'Cinderella’s ball gown',
  'Дитяча бальна сукня': 'Children’s ball gown',
  'Діадема, рукавички й перука': 'Tiara, gloves and wig',
  'Дитячі діадема, рукавички й перука': 'Children’s tiara, gloves and wig',
  'Костюм кота-мисливця': 'Hunter cat suit',
  'Дитячий костюм кота-мисливця': 'Children’s hunter cat suit',
  'Мушкетерський плащ': 'Musketeer’s cloak',
  'Дитячий мушкетерський плащ': 'Children’s musketeer cloak',
  'Капелюх із пером': 'Plumed hat',
  'Дитячий капелюх із пером': 'Children’s plumed hat',
  Лис: 'Fox',
  'Помаранчевий плюшевий комбінезон зі світлою грудкою та пухнастим хвостом, а до нього шапка з гострими вушками.':
    'An orange plush jumpsuit with a light chest and a bushy tail, plus a hat with pointed ears.',
  'М’який комбінезон лиса на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up fox jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Лисичка: 'Vixen',
  'Помаранчева сукня з пишною спідничкою, пухнастий хвіст із білим кінчиком і шапка з гострими вушками.':
    'An orange dress with a full skirt, a bushy white-tipped tail and a hat with pointed ears.',
  'Сукня лисички з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A fox dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Вовк: 'Wolf',
  'Сірий плюшевий комбінезон зі світлою грудкою, пухнастий хвіст і шапка з мордочкою. Для казок, де вовк зовсім не злий.':
    'A grey plush jumpsuit with a light chest, a bushy tail and a hat with a muzzle. For tales where the wolf is not bad at all.',
  'М’який комбінезон вовка на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up wolf jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Вовчиця: 'She-wolf',
  'Сіра сукня з пишною спідничкою, пухнастий хвіст і шапка з вушками. Для лісових свят і вистав.':
    'A grey dress with a full skirt, a bushy tail and a hat with ears. For forest parties and plays.',
  'Сукня вовчиці з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A wolf dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Зайчик: 'Hare',
  'Білий плюшевий комбінезон із круглим хвостиком і шапка з довгими вухами. Класика новорічних ранків.':
    'A white plush jumpsuit with a round tail and a hat with long ears. A classic of New Year parties.',
  'М’який комбінезон зайчика на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up hare jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Зайчиха: 'Hare in a skirt',
  'Біла сукня з пишною спідничкою, круглий хвостик і шапка з довгими вухами.':
    'A white dress with a full skirt, a round tail and a hat with long ears.',
  'Сукня зайчихи з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A hare dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Ведмідь: 'Bear',
  'Коричневий плюшевий комбінезон із медовою грудкою та шапка з круглими вухами. Теплий, тож годиться і для вулиці.':
    'A brown plush jumpsuit with a honey-coloured chest and a hat with round ears. Warm enough for outdoors.',
  'М’який комбінезон ведмедя на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up bear jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Ведмедиця: 'She-bear',
  'Коричнева сукня з пишною спідничкою, медова грудка й шапка з круглими вухами.':
    'A brown dress with a full skirt, a honey-coloured chest and a hat with round ears.',
  'Сукня ведмедиці з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A bear dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Кіт: 'Tomcat',
  'Чорний плюшевий комбінезон із білою грудкою й лапками, тонкий хвіст і шапка з вусами.':
    'A black plush jumpsuit with a white chest and paws, a thin tail and a hat with whiskers.',
  'М’який комбінезон кота на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up cat jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Кішечка: 'Kitty',
  'Чорна сукня з пишною спідничкою, білі лапки, тонкий хвіст і шапка з вусами.':
    'A black dress with a full skirt, white paws, a thin tail and a hat with whiskers.',
  'Сукня кішечки з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A cat dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Лев: 'Lion',
  'Золотистий плюшевий комбінезон, хвіст із китичкою та шапка з густою гривою. Для найсміливіших, а ще для Дня Львова.':
    'A golden plush jumpsuit, a tufted tail and a hat with a thick mane. For the bravest, and for Lviv City Day too.',
  'М’який комбінезон лева на блискавці, хвіст і тепла шапка з вушками. Обличчя відкрите, рухатися легко.':
    'A soft zip-up lion jumpsuit, a tail and a warm hat with ears. The face is open and it is easy to move.',
  Левиця: 'Lioness',
  'Золотиста сукня з пишною спідничкою, хвіст із китичкою та шапка з гривою.':
    'A golden dress with a full skirt, a tufted tail and a hat with a mane.',
  'Сукня левиці з пишною спідничкою, хвіст, теплі колготи й шапка з вушками. Обличчя відкрите.':
    'A lion dress with a full skirt, a tail, warm tights and a hat with ears. The face is open.',
  Зірочка: 'Little star',
  'Блискуча сукня, велика зірка за спиною і ще одна на обручі. Сяє навіть без гірлянд.':
    'A sparkling dress, a large star behind the back and another on the headband. It shines even without fairy lights.',
  'Блискуча сукня з м’якою зіркою за спиною та зіркою на обручі. Для новорічного ранку.':
    'A sparkling dress with a soft star on the back and a star on the headband. For a New Year party.',
  Янгол: 'Angel',
  'Біла атласна туніка із золотим поясом, крила з трьох рядів пір’я та німб. І до ялинки, і до вертепу.':
    'A white satin tunic with a golden belt, wings of three rows of feathers and a halo. For the Christmas tree and the nativity play alike.',
  'Біла туніка, легкі крила на м’яких лямках і німб на обручі. Для вертепу й новорічних вистав.':
    'A white tunic, light wings on soft straps and a halo on a headband. For nativity plays and New Year shows.',
  'Санта-Клаус': 'Santa Claus',
  'Червоний кожушок із хутряною опушкою, штани, пасок із пряжкою, чоботи й ковпак. Борода додається за бажанням.':
    'A red coat with fur trim, trousers, a buckled belt, boots and a hat. The beard is optional.',
  'Червоний кожушок з опушкою, штани, пасок і ковпак. М’яку бороду на гумці можна додати.':
    'A red coat with fur trim, trousers, a belt and a hat. You can add a soft beard on an elastic band.',
  'Ельф Санти': 'Santa’s elf',
  'Жакет із зубчастим коміром, смугасті колготи, чоботи із загнутими носками й ковпак із вушками. Дзвіночки справді дзвенять.':
    'A jacket with a zigzag collar, striped tights, curled boots and a hat with ears. The bells really ring.',
  'Жакет із зубчастим коміром, смугасті колготи й ковпак із гострими вушками та дзвіночком.':
    'A jacket with a zigzag collar, striped tights and a hat with pointed ears and a bell.',
  Ялинка: 'Christmas tree',
  'Три пухнасті яруси з кульками й гірляндою, а на голові верхівка із зіркою. На святі вас точно помітять.':
    'Three fluffy tiers with baubles and a garland, and a tree top with a star on your head. You will certainly be noticed.',
  'Пухнасті яруси з легкими кульками та верхівка із зіркою. Під ними зелена сорочка й штани, тож не змерзнеш.':
    'Fluffy tiers with light baubles and a tree top with a star. A green shirt and trousers underneath keep you warm.',
  Марія: 'Mary',
  'Світла лляна сукня, пояс і довге блакитне покривало з каптуром. Головна роль у вертепі.':
    'A light linen dress, a sash and a long blue veil with a hood. The leading part in the nativity play.',
  'Світла сукня з поясом і м’яке блакитне покривало. Для різдвяної вистави в школі чи церкві.':
    'A light dress with a sash and a soft blue veil. For a Christmas play at school or church.',
  Йосип: 'Joseph',
  'Довга туніка з домотканим поясом, смугаста хустка, борода й дорожня палиця.':
    'A long tunic with a homespun sash, a striped headscarf, a beard and a walking staff.',
  'Туніка з поясом, смугаста хустка, м’яка борода на гумці та легка палиця.':
    'A tunic with a sash, a striped headscarf, a soft beard on an elastic band and a light staff.',
  'Цар зі Сходу': 'King from the East',
  'Парчева туніка, мантія з горностаєвим коміром, корона, борода і скринька з дарами. Один із трьох царів вертепу.':
    'A brocade tunic, a mantle with an ermine collar, a crown, a beard and a chest of gifts. One of the three kings of the nativity play.',
  'Туніка з візерунком, мантія, легка корона та скринька, у яку справді можна щось покласти.':
    'A patterned tunic, a mantle, a light crown and a chest that really holds something.',
  Пастушок: 'Shepherd',
  'Вишита сорочка, кептар на овчині, червоний пояс, капелюх і ґирлиґа. Пастух із карпатської полонини.':
    'An embroidered shirt, a sheepskin vest, a red sash, a hat and a crook. A shepherd from a Carpathian meadow.',
  'Вишита сорочка, теплий кептар, капелюх і легка ґирлиґа. Для вертепу й шкільних свят.':
    'An embroidered shirt, a warm vest, a hat and a light crook. For nativity plays and school parties.',
  Звіздар: 'Star bearer',
  'Вишиванка, шаровари, смушева шапка й різдвяна зірка зі стрічками. Той, хто веде за собою колядників.':
    'A vyshyvanka, sharovary trousers, a lambskin hat and a carol star with ribbons. The one who leads the carol singers.',
  'Вишиванка, шаровари, шапка й легка восьмикутна зірка зі стрічками. Колядувати будуть усі.':
    'A vyshyvanka, sharovary trousers, a hat and a light eight-pointed star with ribbons. Everyone will want to sing carols.',
  'Великодній кролик': 'Easter bunny',
  'Плюшевий костюм із довгими вухами, жилетка, метелик і кошик крашанок. Саме він ховає яйця в саду.':
    'A plush suit with long ears, a waistcoat, a bow tie and a basket of painted eggs. The one who hides eggs in the garden.',
  'М’який костюм із вухами, жилетка з метеликом і кошик для пошуку крашанок.':
    'A soft suit with ears, a waistcoat with a bow tie and a basket for the egg hunt.',
  Курчатко: 'Chick',
  'Пухнасте жовте тільце, крильця, шапка з дзьобиком і чубчиком та помаранчеві лапки.':
    'A fluffy yellow body, little wings, a hat with a beak and a tuft, and orange feet.',
  'Легке пухнасте тільце, крильця й шапка з дзьобиком. У ньому кумедно ходити, і в цьому вся суть.':
    'A light fluffy body, little wings and a hat with a beak. You waddle in it, and that is the whole point.',
  Писанка: 'Pysanka',
  'Велике яйце з ромбами, зорями й клинцями, біла сорочка та вінок зі стрічками.':
    'A big egg with diamonds, stars and wedges, a white shirt and a wreath with ribbons.',
  'Легке яйце з писанковим узором, біла сорочка й вінок зі стрічками. Для великодніх гаївок.':
    'A light egg with a pysanka pattern, a white shirt and a wreath with ribbons. For Easter songs and games.',
  'Лялькова сукня з мереживним коміром, панталони з рюшами й блакитні локони з бантом.':
    'A doll dress with a lace collar, frilled pantaloons and blue curls with a bow.',
  'Пишна сукня з мереживом, панталони та м’яка блакитна перука з бантом.':
    'A full dress with lace, pantaloons and a soft blue wig with a bow.',
  Буратіно: 'Buratino',
  'Курточка, короткі штани, смугасті панчохи, ковпак і довгий ніс на гумці. Золотий ключик додається за бажанням.':
    'A jacket, breeches, striped stockings, a cap and a long nose on an elastic band. The golden key is optional.',
  'Курточка, короткі штани, ковпак і м’який довгий ніс. Золотий ключик можна додати.':
    'A jacket, breeches, a cap and a soft long nose. You can add the golden key.',
  'Червона Шапочка': 'Little Red Riding Hood',
  'Червоний оксамитовий плащик із каптуром, блуза, жилетка на шнурівці та зелена спідниця. Кошик із пиріжками можна додати.':
    'A red velvet hooded cape, a blouse, a laced bodice and a green skirt. You can add the basket of pies.',
  'Червоний плащик із каптуром, блуза, жилетка й спідничка. Кошик для бабусі можна додати.':
    'A red hooded cape, a blouse, a vest and a little skirt. You can add a basket for grandma.',
  'Попелюшка на балу': 'Cinderella at the ball',
  'Пишна атласна сукня з бантом, висока зачіска, діадема й білі рукавички. Повернути можна й після півночі.':
    'A full satin gown with a bow, an updo, a tiara and white gloves. You may return it after midnight.',
  'Пишна атласна сукня з бантом, діадема, рукавички й м’яка перука. Для балу, де чекають принцесу.':
    'A full satin gown with a bow, a tiara, gloves and a soft wig. For a ball that awaits a princess.',
  'Кіт у чоботях': 'Puss in Boots',
  'Рудий кіт у високих чоботях, плащі та капелюсі з пером. Шаблю можна додати, щоб розмовляти з людожером упевненіше.':
    'A ginger cat in tall boots, a cloak and a plumed hat. Add a sabre to talk to the ogre with more confidence.',
  'Рудий костюм із хвостом, плащ і капелюх із пером. М’яку шаблю можна додати.':
    'A ginger suit with a tail, a cloak and a plumed hat. You can add a soft sabre.',
  Борода: 'Beard',
  Жакет: 'Jacket',
  Ковпак: 'Cap',
  Зірка: 'Star',
  Мантія: 'Mantle',
  Жилетка: 'Waistcoat',
  Ключик: 'Key',
  Кошик: 'Basket',
  'До сплати': 'To pay',
  'Коли забираєте костюм': 'When you pick up the costume',
  'Або виберіть будь-який відтінок на тканині.': 'Or pick any shade on the fabric.',
  'Пораховано за одну добу. Виберіть дати, і сума стане точною.':
    'Calculated for one day. Choose the dates and the amount will be exact.',
  Насиченість: 'Saturation',
  'Код кольору': 'Colour code',
  'Код кольору: # і шість цифр або літер від a до f': 'Colour code: # and six digits or letters from a to f',

  // packages/shared/input.ts
  'Щонайменше 8 символів, серед них літера й цифра': 'At least 8 characters, including a letter and a digit',
  'Утримати можна не більше за заставу: {0}': 'You cannot withhold more than the deposit: {0}',
  'Можна додати не більше {0} фото, зайві пропущено': 'You can add up to {0} photos, the extra ones were skipped',
  'Файл завеликий. Виберіть менший.': 'The file is too large. Choose a smaller one.',
  'Забагато запитів за короткий час. Зачекайте хвилину й спробуйте ще раз.':
    'Too many requests in a short time. Wait a minute and try again.',
  'Сервер не зміг відповісти. Спробуйте ще раз за хвилину.': 'The server could not respond. Try again in a minute.',
  'Код: літери, цифри й дефіс, від 2 до 20 символів': 'Code: letters, digits and hyphens, 2 to 20 characters',
  'Введіть код із бирки': 'Enter the code from the tag',
  'Код кольору: # і шість знаків, цифри або літери від a до f. Наприклад, #8a2be2.':
    'Colour code: # and six characters, digits or letters from a to f. For example, #8a2be2.',
  'Не більше 20 тематик': 'No more than 20 themes',
  'Не більше 20 речей': 'No more than 20 pieces',
  'Не більше 10 знижок': 'No more than 10 discounts',
  'Напишіть, що ви зробили, хоча б одним словом': 'Write what you did, at least one word',
  Причина: 'Reason',
  'Ціна: вкажіть суму цифрами': 'Price: enter the amount in digits',
  'Ціна не може бути від’ємною': 'The price cannot be negative',
  Коментар: 'Comment',
  'Напишіть словами, що не так із річчю': 'Describe in words what is wrong with the piece',
  Відповідь: 'Answer',
  '{0}: вкажіть число цифрами': '{0}: enter a number in digits',
  '{0}: від {1} до {2} см': '{0}: from {1} to {2} cm',
  '{0}: {1} см не буває при зрості {2} см. Перевірте обидва числа.':
    '{0}: {1} cm is not possible at a height of {2} cm. Check both numbers.',
  'Талія набагато більша за груди чи стегна. Перевірте числа.':
    'The waist is much larger than the chest or hips. Check the numbers.',
  'Груди й стегна надто різняться. Перевірте числа.': 'The chest and hips differ too much. Check the numbers.',
  'Перевірте це значення': 'Check this value',
  '{0}: заповніть поле': '{0}: fill in this field',
  '{0}: щонайменше {1} символи': '{0}: at least {1} characters',
  '{0}: потрібні слова, а не лише цифри чи знаки': '{0}: use words, not only digits or symbols',
  'Не довше 300 символів': 'No longer than 300 characters',
  'Поясніть клієнту причину словами': 'Explain the reason to the client in words',
  'Пошук: не довше 80 символів': 'Search: no longer than 80 characters',
  '{0}: від {1} до {2} грн': '{0}: from {1} to {2} UAH',
  '{0}: вкажіть суму цифрами': '{0}: enter the amount in digits',
  'Вкажіть число цифрами': 'Enter a number in digits',
  'Від {0} до {1}': 'From {0} to {1}',
  'Ім’я: щонайменше 2 літери': 'Name: at least 2 letters',
  'Ім’я: не довше 80 символів': 'Name: no longer than 80 characters',
  'Ім’я: лише літери, пробіл, дефіс і апостроф': 'Name: only letters, spaces, hyphens and apostrophes',
  'Вкажіть пошту': 'Enter your email',
  'Пошта: не довше 254 символів': 'Email: no longer than 254 characters',
  'Пароль: щонайменше 8 символів': 'Password: at least 8 characters',
  'Пароль задовгий. Вистачить 8–30 символів.': 'The password is too long. 8–30 characters is enough.',
  'Пароль: потрібні щонайменше одна літера й одна цифра': 'Password: at least one letter and one digit are needed',
  'Телефон: лише цифри, на зразок +380 67 123 45 67': 'Phone: digits only, like +380 67 123 45 67',
  Бюджет: 'Budget',
  'Код: не довше 20 символів': 'Code: no longer than 20 characters',
  Сума: 'Amount',
  'Опишіть пошкодження словами': 'Describe the damage in words',
  Відгук: 'Review',
  Доплата: 'Extra payment',
  'Поставте позначку, що погоджуєтеся з умовами': 'Tick the box to agree to the terms',
  'Вільний лише {0} колір. {1}': 'Only {0} is free. {1}',
  'Не показувати': 'Do not show',
  'Для кого образ': 'Who the look is for',
  'Дитячі й дорослі речі мають різні розміри, тому починаємо з цього.':
    'Children’s and adult items come in different sizes, so we start here.',
  'Гардероб не завантажився': 'The wardrobe did not load',
  'Завантажуємо гардероб': 'Loading the wardrobe',
  '{0} з цього образу зараз немає в прокаті. Виберіть щось замість.':
    '{0} from this look not available right now. Choose something else instead.',
  'Почати з готового костюма': 'Start from a ready costume',
  'Виберіть костюм': 'Choose a costume',
  'Зняти все': 'Take everything off',
  'Ваш образ': 'Your look',
  'Ці речі разом не вдягнути': 'These items cannot be worn together',
  'Порада стиліста, бронювати вона не заважає': 'A stylist’s tip, you can still book',
  'Дати, коли всі речі вільні разом': 'Dates when all items are free together',
  'Це ціна за одну добу. Виберіть дати, щоб забронювати.': 'This is the price for one day. Choose dates to book.',
  'Щоб змінити лише колір готового костюма, відкрийте': 'To change only the colour of a ready costume, open',
  'його сторінку в каталозі': 'its page in the catalogue',
  'Додати речі з інших костюмів': 'Add items from other costumes',
  'Візьміть цей комплект за основу й додайте чужий плащ, корону чи посох. Там кожна річ має свою ціну й заставу.':
    'Take this outfit as a base and add another cloak, crown or staff. There every item has its own price and deposit.',
  'Власний образ для дитини': 'Own look for a child',
  'Власний образ': 'Own look',
  'Власний образ із речей різних костюмів': 'Own look made of items from different costumes',
  '{0} за добу, застава {1}': '{0} per day, deposit {1}',
  'Застава за річ, грн': 'Deposit per item, UAH',
  'Діє у власних образах. Готовий костюм має свою.': 'Applies to own looks. A ready costume has its own deposit.',
  'Усі речі вільні разом': 'All items are free together',
  'Разом усі речі на ці дати не взяти': 'Not all items are free together on these dates',
  'Що взяти замість зайнятого': 'What to take instead of the booked items',
  'Кожна річ окремо, {0}': 'Each item separately, {0}',
  'оренда та застава': 'rental and deposit',
  'один розмір на всіх': 'one size fits all',
  '{0} см, {1}': '{0} cm, {1}',
  Зняти: 'Take off',
  Гардероб: 'Wardrobe',
  'Пошук серед усіх речей': 'Search all items',
  'Річ або костюм, наприклад пірат': 'An item or a costume, for example pirate',
  'Місце речі': 'Where the item goes',
  ', уже вибрано': ', already chosen',
  'Такої речі немає. Спробуйте коротше слово або назву костюма.': 'There is no such item. Try a shorter word or a costume name.',
  'Показати ще': 'Show more',
  'з костюма «{0}»': 'from “{0}”',
  'від {0}': 'from {0}',
  'Взято, натисніть, щоб зняти': 'Taken, press to take off',
  'Замість: {0}': 'Instead of: {0}',
  Взяти: 'Take',
  'Манекен зараз не показується, але образ можна скласти й без нього.':
    'The mannequin is not available right now, but you can put the look together without it.',
  'Візьміть хоча б одну річ': 'Take at least one item',
  'Сукня або костюм': 'Dress or suit',
  Верх: 'Top',
  Низ: 'Bottom',
  'Плащ або крила': 'Cloak or wings',
  'На голову': 'Headwear',
  Обличчя: 'Face',
  'У руки': 'In hands',
  'На пояс': 'On the belt',
  '«{0}» і «{1}» займають одне місце: {2}': '“{0}” and “{1}” take the same place: {2}',
  '«{0}» вдягають цілком, тому «{1}» разом не підійде': '“{0}” is a full outfit, so “{1}” does not go with it',
  'Забагато речей в одному образі': 'Too many items in one look',
  'Кожну річ можна взяти один раз': 'Each item can be taken once',
  'Календар показує не більше 62 днів': 'The calendar shows 62 days at most',
  ', застава {0} → {1}': ', deposit {0} → {1}',
  'Змінено річ {0}{1}{2}': 'Item {0} changed{1}{2}',
  'Речі {0}у такому кольорі й розмірі зараз немає': 'Item {0}is not available in this colour and size right now',
  'Зайнято, вільний розмір: {0}': 'Booked, free size: {0}',
  'Без речі «{0}»': 'Without “{0}”',
  '{0}, {1} замість «{2}»': '{0}, {1} instead of “{2}”',
  '{0}: розмір {1} замість {2}': '{0}: size {1} instead of {2}',
  'Відгуки збираємо лише про готові костюми': 'We collect reviews only about ready costumes',
  'Цих речей немає в прокаті': 'These items are not available for rent',
  '«{0}» здаємо лише з готовим костюмом': '“{0}” is rented only with a ready costume',
  'В одному образі не поєднуємо дорослі й дитячі речі': 'Adult and children’s items cannot be combined in one look',
  '{0}, {1} за добу': '{0}, {1} per day',
  'До образу й дат': 'To the look and dates',
  'Це частина сімейного замовлення. Підтвердити його можна для всіх разом.':
    'This is part of a family order. You can confirm it for everyone at once.',
  'Це частина сімейного замовлення.': 'This is part of a family order.',
  'Уся родина': 'The whole family',
  'Сімейне замовлення': 'Family order',
  'Такого сімейного замовлення немає': 'There is no such family order',
  'Замовлення не завантажилось': 'The order did not load',
  'Завантажуємо замовлення…': 'Loading the order…',
  'Скасувати костюми для всієї родини? Безкоштовний строк минув, скасування коштує {0}.':
    'Cancel the costumes for the whole family? The free period has passed, cancelling costs {0}.',
  'Скасувати костюми для всієї родини безкоштовно? Дати одразу стануть вільними для інших.':
    'Cancel the costumes for the whole family for free? The dates will open up for others right away.',
  'Сімейне замовлення №{0}, {1}': 'Family order No. {0}, {1}',
  'Костюми для всіх тримаємо ще': 'We are holding everyone’s costumes for',
  'Підтвердити для всіх': 'Confirm for everyone',
  'Усе перевірено, костюми чекають на вас {0}.': 'Everything is checked, the costumes will be ready for you on {0}.',
  'Бронь №{0}{1}': 'Booking No. {0}{1}',
  'Оренда для всіх': 'Rental for everyone',
  'Щоб змінити чи скасувати щось для однієї людини, відкрийте її костюм зі списку.':
    'To change or cancel something for one person, open their costume from the list.',
  'Скасувати для всієї родини': 'Cancel for the whole family',
  'Костюми для всієї родини': 'Costumes for the whole family',
  'Виберіть тему, а далі костюм і розмір для мами, тата й кожної дитини. Покажемо дні, коли вільно все разом, і забронюємо одним замовленням.':
    'Pick a theme, then a costume and size for mum, dad and each child. We will show the days when everything is free together and book it as one order.',
  'Теми не завантажилися': 'The themes did not load',
  'Завантажуємо теми': 'Loading themes',
  '{0}: хто йде': '{0}: who is going',
  'Додати дитину': 'Add a child',
  'Додати дорослого': 'Add an adult',
  'Це найбільша родина для одного замовлення. Для решти створіть ще одне.':
    'This is the largest family for one order. Create another one for the rest.',
  'Розмірна сітка': 'Size chart',
  'Дати й ціна': 'Dates and price',
  'Виберіть розмір кожному, і тут з’явиться календар. Ще без розміру: {0}.':
    'Pick a size for everyone and the calendar will appear here. Still without a size: {0}.',
  'Вільно для всієї родини': 'Free for the whole family',
  'Вільно, але комусь в іншому кольорі': 'Free, but someone gets a different colour',
  'Не всім вистачає костюмів на ці дати': 'There are not enough costumes for everyone on these dates',
  'Узяти вільні кольори': 'Take the free colours',
  'Знижку {0}% за тривалість уже враховано.': 'The {0}% discount for the length of the rental is already included.',
  'Разом за {0}': 'Total for {0}',
  добу: 'day',
  'Усією родиною': 'With the whole family',
  'Родина «{0}», {1}': 'Family “{0}”, {1}',
  Родині: 'Family',
  '{0}: костюм': '{0}: costume',
  '{0}: розмір': '{0}: size',
  'ще не вибрано': 'not chosen yet',
  'Кольори й додаткові деталі': 'Colours and extra details',
  Мама: 'Mum',
  Тато: 'Dad',
  'Дитина {0}': 'Child {0}',
  'Дорослий {0}': 'Adult {0}',
  'У сімейному замовленні щонайменше двоє': 'A family order needs at least two people',
  'Не більше {0} людей': 'No more than {0} people',
  'Одну річ не можна видати двом людям': 'One item cannot be given to two people',
  'Лісова родина': 'Forest family',
  'Лисиці, вовки, зайці й ведмеді. Можна всім бути лисенятами, а можна зібрати цілу галявину.':
    'Foxes, wolves, hares and bears. You can all be foxes or gather a whole forest clearing.',
  'Майстерня Санти': 'Santa’s workshop',
  'Тато роздає подарунки, мама сяє зіркою, а діти допомагають: ельфами, зірочками чи ялинками.':
    'Dad hands out presents, mum shines as a star, and the children help as elves, little stars or fir trees.',
  'Родинний вертеп': 'Family nativity play',
  'Марія, Йосип, янголи, пастушки та звіздар. Готовий склад для колядування й різдвяної вистави.':
    'Mary, Joseph, angels, shepherds and a star bearer. A ready cast for carolling and a Christmas play.',
  'Великодній ранок': 'Easter morning',
  'Писанка, кролик із кошиком крашанок і курчатка, які щойно вилупилися.':
    'A painted egg, a bunny with a basket of eggs and freshly hatched chicks.',
  'Казковий бал': 'Fairy-tale ball',
  'Попелюшка танцює з Котом у чоботях, а поруч Мальвіна, Буратіно й Червона Шапочка.':
    'Cinderella dances with Puss in Boots, next to Malvina, Buratino and Little Red Riding Hood.',
  'Є в іншому кольорі': 'Available in another colour',
  'Останній такий комплект уже взяв хтось із родини': 'Someone in the family has already taken the last such set',
  'Костюми для всієї родини, «{0}», чекатимуть на вас {1}. Адреса: {2}.':
    'Costumes for the whole family, “{0}”, will be ready for you on {1}. Address: {2}.',
  'Костюми сімейного замовлення «{0}» знову вільні. Їх можна забронювати ще раз.':
    'The costumes of the family order “{0}” are free again. You can book them once more.',
  'Такої сімейної теми немає': 'There is no such family theme',
  'Цей костюм не входить до сімейної теми': 'This costume is not part of the family theme',
  'Один із костюмів щойно зайняли на ці дати': 'One of the costumes has just been taken for these dates',
  'Скасувати вже нічого: костюми видано або броні закрито':
    'There is nothing left to cancel: the costumes are issued or the bookings are closed',
  'Сімейні теми': 'Family themes',
  'сімейну тему': 'family theme',
  'сімейні теми': 'family themes',
  'сімейних тем': 'family themes',
  'Спробуйте коротший запит.': 'Try a shorter search.',
  'Ціна за чотирьох: мама, тато й двоє дітей. Склад можна змінити.':
    'Price for four: mum, dad and two children. You can change who is going.',
  'Розміри, кольори й дати виберете в самій темі, для кожного окремо.':
    'You will pick sizes, colours and dates inside the theme, separately for each person.',
  'Скласти образ': 'Mix a look',
  'Пошити на замовлення': 'Made to order',
  'Місце речі в образі': 'Place in a look',
  'Скласти образ із цим костюмом': 'Mix a look with this costume',
  'Складіть образ і збережіть його, а він чекатиме тут.': 'Mix a look and save it, and it will wait for you here.',
  'Поєднайте готові речі з різних костюмів прокату, наприклад камзол пірата й корону королеви, і візьміть їх в оренду разом.':
    'Combine ready items from different rental costumes, such as a pirate coat and a queen’s crown, and rent them together.',
  'Опишіть костюм, якого немає в каталозі: ми його пошиємо, а ви доплатите частину вартості й візьмете в оренду першими.':
    'Describe a costume the catalogue does not have: we will sew it, and you pay part of the cost and are the first to rent it.',
  'для кого костюм': 'who the costume is for',
  дати: 'the dates',
  'розмір або мірки': 'a size or measurements',
  'Підбір за вас': 'Picked for you',
  'Усі костюми': 'All costumes',
  'Лишилося вказати: {0}. Решта за бажанням.': 'Still needed: {0}. The rest is optional.',
  'Ще трохи, і підберемо': 'Almost there',
  'Підібрати за мене': 'Pick for me',
  'Показати образи': 'Show the looks',
  'Бюджет: вкажіть суму цифрами': 'Budget: enter the amount in digits',
  'Немає речей вибраного кольору': 'No items in the chosen colour',
  'Складемо готові комплекти за вашим вибором': 'We will put together complete sets from your choices',
  вкажіть: 'needed',
  'за мірками': 'by measurements',
  'Показати фільтри': 'Show filters',
  'Показати фільтри: {0}': 'Show filters: {0}',
  'Пошук, наприклад пірат': 'Search, for example pirate',
};

export default en;
