"""Writes the two language stylesheets and the icons of the prototype from the tables below."""
import pathlib
here = pathlib.Path(__file__).resolve().parent.parent / "web.magic-hub"
TEXT = """
account|Account|Аккаунт
status|Settings|Настройки
settings|Settings|Настройки
language|Language|Язык
debug|Debug|Отладка
index-mode|Index|Список
session|Session|Сеанс
group|Workspace|Рабочее место
person|Person|Участник
question|Question|Вопрос
action|Action|Действие
task|Task|Задача
record|Record|Запись
home|Dashboard|Обзор
groups|Workspaces|Рабочие места
sessions|Sessions|Сеансы
people|People|Участники
questions|Inbox|Входящие
actions|Actions|Действия
tasks|Tasks and lines|Задачи и очереди
actions-tree|All actions by address|Все действия по адресам
data|Team data|Данные команды
places|Places|Места
consoles|Consoles|Консоли
config|Configuration|Конфигурация
manuals|Manuals|Справка
waiting|Waiting for you|Ждут вас
running|Running now|Сейчас работает
lines|Lines|Очереди
windows|Open windows|Открытые окна
open|Open|Открыть
open-tab|Open in new tab|Открыть в новой вкладке
message|Send a message|Отправить сообщение
pause|Pause|Приостановить
resume|Resume|Продолжить
stop|Stop|Остановить
launch|Start a session|Начать сеанс
add-to-group|Add to a workspace|Добавить к рабочему месту
unlink|Remove from the list|Убрать из списка
link|Link a rig|Подключить машину
create-group|Create a workspace|Создать рабочее место
leave-group|Leave|Покинуть
find|Search|Поиск
group-focus|Show only this|Показать только это
group-unfocus|Show all|Показать все
invite|Invite a person|Пригласить участника
drop-member|Remove from the workspace|Убрать из рабочего места
run|Run|Запустить
run-again|Run again|Запустить снова
answer|Answer|Ответить
allow|Allow|Разрешить
deny|Deny|Отклонить
logout|Sign out|Выйти
profile|Profile|Профиль
app-settings|Application settings|Настройки приложения
tokens|API tokens|Токены API
keys|Keys and passkeys|Ключи доступа
privacy|Privacy policy|Политика конфиденциальности
contact|Contact us|Связаться с нами
drop-account|Delete the account|Удалить аккаунт
reset|Reset|Сбросить
retry|Try again|Повторить
back|Back|Назад
close|Close|Закрыть
minimise|Minimise|Свернуть
cancel|Cancel|Отмена
ok|OK|ОК
menu|Menu|Меню
clear|Clear|Очистить
login|Sign in|Войти
continue|Continue|Далее
have-code|I have a code|У меня есть код
send-code|Send the code|Отправить код
resend|Send again|Отправить снова
reset-password|Reset the password|Сбросить пароль
key|This browser's key|Ключ этого браузера
passkey|Passkey|Passkey
google|Google|Google
keycloak|KeyCloak|KeyCloak
facebook|Facebook|Facebook
demo|Look around as a guest|Войти гостем
or|or|или
lang-en|English|English
lang-ru|Русский|Русский
lang-browser|As the browser|Как в браузере
lang-system|As the system|Как в системе
look-baseline|Baseline|Базовый
look-simple|Simple|Простой
look-boring|Boring|Скучный
look-desktop|Desktop|Настольный
show-connecting|Show: connecting|Показать: соединение
show-offline|Show: offline|Показать: нет связи
show-error|Show: error|Показать: ошибка
show-unknown|Show: unknown address|Показать: неизвестный адрес
show-obsolete|Show: old browser|Показать: старый браузер
show-wait|Show: key not registered|Показать: ключ не зарегистрирован
clear-cookies|Clear cookies|Очистить cookies
clear-caches|Clear caches|Очистить кэш
look-soft|Soft|Мягкий
look-common|As set for everyone|Как задано для всех
as-guest|Try as: guest|Попробовать как: гость
as-client|Try as: client|Попробовать как: клиент
as-owner|Try as: owner|Попробовать как: владелец
participants|Participants|Участники
checklist|Checklist|Список дел
transcript|Transcript|Запись беседы
output|Output|Вывод
send|Send|Отправить
s-connecting|Connecting…|Соединение…
s-offline|No connection to the rig.|Нет связи с машиной.
s-error|The rig could not answer.|Машина не смогла ответить.
s-unknown|There is nothing at this address.|По этому адресу ничего нет.
s-obsolete|Please update your browser.|Пожалуйста, обновите браузер.
s-wait|This browser's key is not registered yet. Ask the owner of the rig to approve it.|Ключ этого браузера ещё не зарегистрирован. Попросите владельца машины подтвердить его.
s-empty|Nothing here.|Здесь пусто.
s-intro|See what your rig is doing, answer its questions and start work from anywhere.|Смотрите, что делает ваша машина, отвечайте на её вопросы и запускайте работу откуда угодно.
s-code-sent|If a contact of this rig holds this address, a code is on its way. It works for 10 minutes.|Если этот адрес есть у контакта этой машины, код уже отправлен. Он действует 10 минут.
s-code-refused|This code does not open the Hub. Check it, or ask for a new one.|Этот код не подошёл. Проверьте его или запросите новый.
s-code|A code goes to this address by e-mail.|Код будет отправлен на этот адрес.
q-logout|Sign out on this device?|Выйти на этом устройстве?
q-reset|Forget everything kept on this device and sign in again?|Забыть всё на этом устройстве и войти снова?
s-address|The rig cannot tell whose address this is. Ask for access, and its owner decides.|Машина не может определить, чей это адрес. Запросите доступ, и её владелец решит.
ask-access|Ask for access|Запросить доступ
access-note|Who you are and what you need|Кто вы и что вам нужно
s-asked|Your request is sent. Sign in again once the owner has let you in.|Запрос отправлен. Войдите снова, когда владелец вас впустит.
s-waits-verdict|This work waits for the verdict of its reviewer. Nothing is asked of you.|Эта работа ждёт решения своего проверяющего. От вас ничего не требуется.
s-wants-access|Asks for access. To let this person in, add the address to a contact in the console.|Просит доступ. Чтобы впустить этого человека, добавьте адрес к контакту в консоли.
dismiss|Dismiss|Отклонить запрос
q-dismiss|Dismiss this request? The address cannot ask again for 30 days.|Отклонить этот запрос? С этого адреса нельзя будет просить снова 30 дней.
new-version|Start the new version|Запустить новую версию
s-demo|These records are made up. Nothing here is of this rig.|Эти записи вымышлены. Здесь нет ничего с этой машины.
s-new-version|A new version of Magic Hub is ready.|Готова новая версия Magic Hub.
q-new-version|What you have typed is not sent yet and will be lost. Start the new version?|Набранный текст ещё не отправлен и пропадёт. Запустить новую версию?
q-drop-account|Your sign-in is removed. The rig keeps the contact record.|Ваш вход будет удалён. Запись контакта на машине останется.
q-stop|Stop this? What it has written so far is kept.|Остановить? Уже записанное сохранится.
q-unlink|Remove this from your list? The session itself goes on.|Убрать из списка? Сам сеанс продолжится.
q-leave-group|Leave this workspace?|Покинуть это рабочее место?
q-drop-member|Remove this person from the workspace?|Убрать участника из рабочего места?
q-create-group|Name of the new workspace|Название рабочего места
q-choose-group|Choose a workspace|Выберите рабочее место
q-invite|E-mail address or name|Адрес e-mail или имя
q-link|Address or key of the rig|Адрес или ключ машины
q-message|Message|Сообщение
q-answer|Your answer|Ваш ответ
q-launch|Who, and what for|Кто и для чего
q-run|Set the parameters|Задайте параметры
q-open-tab|The browser blocked the new tab. Open or copy this address:|Браузер заблокировал вкладку. Откройте или скопируйте адрес:
email|E-mail address|Адрес e-mail
code|Code from the message|Код из письма
password|Password|Пароль
name|Name|Название
who|E-mail address or name|Адрес e-mail или имя
rig|Address or key|Адрес или ключ
text|Text|Текст
member|Who|Кто
goal|What for|Для чего
belongs|Belongs to|Входит в
works-on|Works on|Работает над
source-contact|By the contact record|По записи контакта
source-member|By the team roster and the sessions|По списку команды и сеансам
source-people|By the contact records and the team roster|По записям контактов и списку команды
source-session|By the record of each session|По записи каждого сеанса
holds-up|Holds up|Задерживает
nodes|From the tools of projects|Из инструментов проектов
node|Record|Запись
from-tools|In the tools of projects|В инструментах проектов
waits-since|Waiting since|Ждёт с
show-account|Show: account to confirm|Показать: подтверждение аккаунта
s-account|You are signed in. The owner of the rig has not opened anything for you yet.|Вы вошли. Владелец машины ещё ничего вам не открыл.
comment|Comment|Комментарий
command-line|Command line|Командная строка
dispatch|Dispatch|Планирование
parts|Tools of projects|Инструменты проектов
reload|Read again|Прочитать снова
confirm|Confirm|Подтвердить
s-part|Asking…|Запрашиваю…
s-key-line|This rig does not know the key of this browser yet. Its owner registers this line, and then you try again:|Эта машина ещё не знает ключ этого браузера. Её владелец регистрирует эту строку, и затем вы пробуете снова:
answers|Answers to the question|Ответы на вопрос
talk|What was said|Что говорили
said|Message|Сообщение
jira|Jira|Jira
confluence|Confluence|Confluence
s-searching|Searching …|Идёт поиск …
s-no-answer|It did not answer.|Ответа нет.
said-at|Said|Сказано
s-part-failed|This tool did not answer|Инструмент не ответил
s-features-shown|You may ask for these|Это можно запросить
feature-note|What you need it for|Для чего это нужно
s-feature-asked|Your request is sent. The feature opens here once it is given to you.|Запрос отправлен. Функция откроется здесь, когда вам её дадут.
s-feature-waiting|You asked for it, and an admin decides.|Вы запросили это, решает администратор.
s-feature-dismissed|Your request was dismissed.|Ваш запрос отклонён.
s-team-disabled|The team services of this rig are disabled, so nothing new starts here|Службы команды на этой установке отключены, поэтому новая работа здесь не начинается
s-parts-fault|The tools of the projects could not be read|Не удалось прочитать инструменты проектов
s-tasks-fault|The tasks could not be read|Не удалось прочитать задачи
board|Planned work|План работ
give-work|Ask for work|Попросить о работе
work-order|Ask for another order|Попросить изменить очередь
work-withdraw|Ask to take it back|Попросить отменить
q-give-work|What is to be done, and by whom if it matters|Что сделать и, если важно, кому
q-work-order|When or before what it should be done|Когда или перед чем это сделать
q-work-withdraw|Why it is not needed|Почему это не нужно
s-work-asked|The coordinator of the team has your request and decides on it. It is not in the plan yet.|Ваша просьба у координатора команды, решение за ним. В плане её ещё нет.
item|Item|Задача плана
board-running|Being done|В работе
board-pending|About to start|Скоро начнётся
board-review|To accept|Ждёт приёмки
board-blocked|Blocked|Остановлено
board-backlog|Planned|Запланировано
board-parked|Put aside|Отложено
waits-for|Waits for|Ждёт
blocked-by|Blocked by|Мешает
owned-by|Done by|Делает
s-cut|The text is longer. This is its beginning.|Текст длиннее. Показано начало.
s-cut-start|The output is longer. These are its last lines.|Вывод длиннее. Показаны последние строки.
way-parallel|all at once|все сразу
way-one-at-time|one, no line|по одному, без очереди
way-queue|one after another|по очереди
way-queue-latest|only the newest waits|ждёт только новейшее
show-more|Show more|Показать ещё
review-by|To be accepted by|Примет
documents|Documents|Документы
document|Document|Документ
acting|Acting as|Роль
scope|Workspace|Место
everything|Everything|Всё
kind-workspace|Workspaces|Рабочие места
kind-product|Products|Продукты
kind-organisation|Organisations|Организации
more-lists|More lists|Ещё списки
look|Look|Вид
try-as|Try as|Попробовать как
show-screen|Show a screen|Показать экран
about|About and account|О портале и аккаунте
tier-owner|owner|владелец
tier-admin|admin|администратор
tier-client|client|клиент
tier-contact|contact|контакт
tier-moot|new|новый
refused|This was not done|Это не выполнено
q-profile|You may change your name here. Your address and tier are changed by an administrator of the rig.|Имя можно изменить здесь. Адрес и уровень меняет администратор машины.
q-keys|These keys open the Hub under your name.|Эти ключи открывают Hub от вашего имени.
add-key|Add a key|Добавить ключ
revoke-key|Revoke the key|Отозвать ключ
q-add-key|The line of this browser’s own key is filled in. Paste another one to add another device.|Здесь уже строка ключа этого браузера. Чтобы добавить другое устройство, вставьте его строку.
q-revoke-key|Nobody can sign in with this key any more. It cannot be made active again.|С этим ключом больше нельзя будет войти. Снова включить его нельзя.
add-person|Add a person|Добавить участника
change-person|Change the person|Изменить участника
remove-person|Remove the access|Убрать доступ
suspend-person|Suspend|Приостановить доступ
admit-person|Let in again|Вернуть доступ
save-person|Save|Сохранить
organisation|Organisation|Организация
position|Role|Роль
tier|Tier|Уровень
scopes|Tiers for products|Уровни для продуктов
q-person|The person signs in with the address. Several addresses are separated by commas. A tier for a product is written as product=tier-client.|Участник входит по адресу. Несколько адресов разделяются запятыми. Уровень для продукта пишется так: продукт=tier-client.
q-person-others|The admins decide on this together. It is done once more than half of the admins and owners agree, or as soon as one owner does.|Это решают администраторы вместе. Это будет сделано, когда согласится больше половины администраторов и владельцев или как только согласится один владелец.
person-request|Decision of the admins|Решение администраторов
agree|Agree|Согласиться
refuse|Refuse|Отказать
withdraw-request|Withdraw the request|Отозвать запрос
forget-request|Take it off the list|Убрать из списка
q-withdraw-request|Take this request back? Nothing is changed.|Отозвать этот запрос? Ничего не изменится.
s-wants-save|Asks to save the details or the tier of this person.|Просит сохранить данные или уровень этого участника.
s-wants-drop|Asks to remove the access of this person.|Просит убрать доступ этого участника.
s-wants-suspend|Asks to suspend this person.|Просит приостановить доступ этого участника.
s-wants-admit|Asks to let this person in again.|Просит вернуть доступ этому участнику.
s-wants-keyword|Asks to change what this person may use.|Просит изменить, чем может пользоваться этот участник.
take-away|Take away|Забрать
s-wants-feature|Asks for this feature.|Просит эту функцию.
give-feature|Give|Дать
q-give-feature|Give this feature to the person? It opens for them at once.|Дать эту функцию участнику? Она откроется у него сразу.
q-dismiss-feature|Dismiss this request? The person sees that, and cannot ask again for 30 days.|Отклонить этот запрос? Участник это увидит и не сможет просить снова 30 дней.
person-access|Access|Доступ
own-access|My access|Мой доступ
access-tiers|Tiers|Уровни
scope-team|Everywhere|Везде
access-roles|Roles|Роли
access-features|Features|Функции
feature|Feature|Функция
access-words|Keywords|Ключевые слова
access-meta|Attributes|Свойства
s-no-access|Nothing stands here yet.|Здесь пока ничего нет.
who-has|Who has it|У кого это есть
who-has-what|Who has what|У кого что есть
s-nobody-has|Nobody has it.|Этого ни у кого нет.
look-as|See the Hub their way|Увидеть Хаб их глазами
look-end|Back to my own view|Вернуться к своему виду
s-looking|You see the Hub as|Вы видите Хаб от лица
q-look|This window shows what this person or role sees. Nothing can be sent from it, and the log says that you looked. What you could not give yourself stays closed.|Это окно покажет то, что видит этот участник или эта роль. Отправить из него ничего нельзя, а в журнале останется запись о просмотре. То, что вы сами не можете дать, останется закрытым.
q-looking|You only look here. To send or change anything, go back to your own view.|Здесь вы только смотрите. Чтобы что-то отправить или изменить, вернитесь к своему виду.
another-keyword|Another keyword|Другое ключевое слово
keyword-text|Keyword|Ключевое слово
feature-open|open|открыта
feature-shown|shown, not open|видна, не открыта
feature-hidden|hidden|скрыта
came-by|Came by|Откуда
way-own|given to this person|дано самому участнику
way-taken|, and was taken away|, и отнято
way-none|It counts for nothing while the person has no tier.|Это не действует, пока у участника нет уровня.
default-closed|Closed until it is given.|Закрыта, пока её не дадут.
default-tier|By default it opens from the tier|По умолчанию открывается с уровня
give-keyword|Give access|Дать доступ
keyword-value|Value|Значение
q-give-keyword|Give this to the person? It counts at once.|Дать это участнику? Это начнёт действовать сразу.
q-take-keyword|Take this away from the person? It counts at once.|Забрать это у участника? Это начнёт действовать сразу.
s-said-yes|You agreed.|Вы согласились.
s-said-no|You refused.|Вы отказали.
s-person-open|It waits for the other admins and owners, in their inbox. Nothing is changed yet.|Ждёт остальных администраторов и владельцев: запрос у них во входящих. Пока ничего не изменено.
s-person-stuck|The admins are divided, so an owner decides.|Мнения администраторов разделились, решает владелец.
s-person-agreed|It was agreed and is done.|Согласовано и сделано.
s-person-refused|It was refused. Nothing is changed.|Отказано. Ничего не изменено.
s-person-failed|It could not be done, for the reason given here.|Сделать это не удалось, причина указана здесь.
q-person-kept|Only the owner of the rig may change this person.|Этого участника может изменить только владелец машины.
q-remove-person|The person can no longer sign in: the addresses and tiers are removed and the keys are revoked. The contact record stays.|Участник больше не сможет войти: адреса и уровни убираются, ключи отзываются. Запись контакта остаётся.
q-suspend-person|The person is signed out at once and can no longer sign in. The tiers, the access and the keys stay on the record, and count again once the person is let in.|Участник сразу выйдет из Хаба и не сможет войти. Уровни, доступ и ключи остаются в записи и снова начнут действовать, когда доступ вернут.
q-admit-person|The person can sign in again, with the tiers, the access and the keys on the record.|Участник снова сможет войти, с уровнями, доступом и ключами из своей записи.
q-no-keys|No key is registered for you.|Для вас не зарегистрировано ни одного ключа.
key-used|You signed in with this key|С этим ключом вы вошли
key-revoked|Revoked|Отозван
q-soon|This screen is not drawn yet.|Этот экран ещё не нарисован.
side|Menu side|Сторона меню
side-common|As set for everyone|Как задано для всех
side-left|Left|Слева
side-right|Right|Справа
this-rig|This rig|Эта машина
hub-setup|The Hub for everyone|Хаб для всех
operations|Operations|Операции
administration|People and rights|Люди и права
configuration|Configuration|Конфигурация
rig-consoles|Consoles|Консоли
setup-colours|Colours, over any look|Цвета, поверх любого вида
setup-marks|Logo, font and foot line|Логотип, шрифт и строка внизу
setup-start|What a person starts with|С чего начинает человек
setup-looks|Looks people may choose|Виды на выбор
q-hub-setup|This is what everyone sees until they choose their own look and menu side. An empty field keeps what the look has.|Это видят все, пока не выберут свой вид и сторону меню. Пустое поле оставляет то, что задано видом.
colour-back|Background|Фон
colour-front|Heads and main buttons|Заголовки и главные кнопки
colour-pane|Menu pane|Панель меню
colour-ink|Text|Текст
logo|Logo, a picture up to 200 KB|Логотип, картинка до 200 КБ
logo-tint|One colour: draw it in the text colour of the head|Одним цветом: рисовать цветом текста заголовка
drop-logo|Remove the logo|Убрать логотип
font|Font file, up to 400 KB|Файл шрифта, до 400 КБ
drop-font|Remove the font|Убрать шрифт
privacy-link|Privacy page: an address that begins with https:// or mailto:|Страница о конфиденциальности: адрес, который начинается с https:// или mailto:
contact-link|Contact: an address that begins with https:// or mailto:|Связь: адрес, который начинается с https:// или mailto:
demo-offer|Offer a look round over made-up records, with no sign-in|Предлагать осмотр на вымышленных записях, без входа
foot-line|Line at the foot of the screens|Строка внизу экранов
default-look|Look|Вид
default-side|Menu side|Сторона меню
save|Save for everyone|Сохранить для всех
""".strip().splitlines()
STATE = {"running": ("running", "работает"), "unknown": ("end unknown", "конец неизвестен"), "waiting": ("waits for you", "ждёт вас"), "paused": ("paused", "приостановлен"),
         "closed": ("closed", "закрыт"), "queued": ("in line", "в очереди"), "done": ("done", "готово"),
         "ready": ("ready", "готов"), "unclosed": ("not closed", "не закрыт"), "awaiting-review": ("to accept", "ждёт приёмки"), "starting": ("starting", "запускается"), "finished": ("finished", "завершён"),
         "blocked": ("blocked", "остановлено"), "review": ("to accept", "ждёт приёмки"), "backlog": ("planned", "в плане"), "pending": ("soon", "скоро"), "parked": ("aside", "отложено"),
         "failed": ("failed", "ошибка"), "stopped": ("stopped", "остановлена"), "suspended": ("suspended", "доступ приостановлен")}
FAULT = {"required": ("This is needed.", "Это нужно заполнить."), "wrong": ("This is not written right.", "Это записано неверно."), "long": ("This is too long.", "Слишком длинно."),
         "low": ("This is too small.", "Слишком мало."), "high": ("This is too large.", "Слишком много."), "heavy": ("This file is too large.", "Файл слишком большой."), "inside": ("Look at the marked fields.", "Посмотрите на отмеченные поля.")}
for n, lang in enumerate(("en", "ru")):
    rows = [r.split("|") for r in TEXT]
    css = ['@charset "UTF-8";', "/* Written by make-chrome.py. Chrome text only: data never comes from here. */", "@layer mlt.lang {"]
    css += [f'\t:is([data-t="{r[0]}"], button.button-{r[0]}, label.label-{r[0]}, .menu-{r[0]})::after {{ content: "{r[n + 1]}"; }}' for r in rows]
    css += [f'\tform-error.{k}::after {{ content: "{v[n]}"; }}' for k, v in FAULT.items()]
    css.append('\tform:is([data-form=person], [data-form=profile]) label.label-name::after { content: "%s"; }' % ("Name", "Имя")[n])
    css.append('\tform[data-form=add-key] label.label-key::after { content: "%s"; }' % ("Public key, one line", "Открытый ключ, одна строка")[n])
    css.append('\tform-review label.label-word::after { content: "%s"; }' % ("To go on, type:", "Чтобы продолжить, напишите:")[n])
    css += [f'\t[data-state="{k}"]::after {{ content: "{v[n]}"; }}' for k, v in STATE.items()]
    css.append("\t[data-hint=search]:placeholder-shown + span::after { content: \"%s\"; }" % ("Search", "Поиск")[n])
    (here / f"portal-lang-{lang}.css").write_text("\n".join(css + ["}"]) + "\n", encoding="utf-8")
ICON = {
 "session": "M4 5h16v11H9l-5 4z", "group": "M3 7h7l2 2h9v10H3z", "person": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-5 16-5 16 0",
 "question": "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "action": "M13 2 5 14h6l-1 8 9-13h-6z",
 "task": "M5 4h14v16H5zM8 9h8M8 13h8M8 17h4", "record": "M6 3h9l4 4v14H6zM14 3v5h5", "home": "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
 "menu": "M4 6h16M4 12h16M4 18h16", "close": "M5 5l14 14M19 5 5 19", "back": "M20 12H5M11 5l-7 7 7 7", "minimise": "M5 18h14",
 "more": "M9 5l7 7-7 7", "open": "M4 4h16v16H4zM9 15l6-6M10 9h5v5", "message": "M3 5h18v13H3zM3 6l9 7 9-7", "pause": "M8 5v14M16 5v14",
 "run": "M7 4l13 8-13 8z", "stop": "M6 6h12v12H6z", "add": "M12 5v14M5 12h14", "remove": "M5 12h14", "logout": "M14 4h6v16h-6M4 12h11M11 8l4 4-4 4",
 "settings": "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4", "language": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18",
 "key": "M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 11h9v4M17 11v3", "reset": "M12 3v9M7 6.5a8 8 0 1 0 10 0", "retry": "M19 12a7 7 0 1 1-2-5M20 4v5h-5", "connect": "M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M12 8a4 4 0 0 0-4 4M12 16a4 4 0 0 0 4-4", "debug": "M8 8h8v8a4 4 0 0 1-8 0zM9 8a3 3 0 0 1 6 0M4 11h4M16 11h4M4 18h4M16 18h4",
 "search": "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5", "check": "M4 12l6 6L20 6", "trash": "M5 7h14M10 7V4h4v3M7 7l1 14h8l1-14", "link": "M9 15l6-6M8 11l-3 3a4 4 0 0 0 5 5l3-3M16 13l3-3a4 4 0 0 0-5-5l-3 3",
 "look": "M2 12c5-9 15-9 20 0-5 9-15 9-20 0M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
 "info": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7v.5", "ban": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8", "line": "M4 6h6M4 12h10M4 18h16", "offline": "M4 4l16 16M7 17h10a4 4 0 0 0 1-7M6 10a4 4 0 0 0 0 7", "warn": "M12 3 2 20h20zM12 10v4M12 17v.5",
 "tools": "M5 3l3.5 3.5-2 2L3 5a4.5 4.5 0 0 0 6 6l8.5 8.5a2.1 2.1 0 0 0 3-3L12 8a4.5 4.5 0 0 0-7-5M14.5 7.5l3-3L21 3l-1.5 3.5-3 3M7.5 13.5l-4 4a2.1 2.1 0 0 0 3 3l4-4"}
for name, path in ICON.items():
    (here / "i" / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="{path}"/></svg>\n')
(here / "portal-icons.css").write_text("@layer mlt.app {\n" + "".join(f'\t:is([data-i="{n}"], [data-icon="{n}"])::before {{ mask-image: url(i/{n}.svg); }}\n' for n in ICON) + "}\n")
