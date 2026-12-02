#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Генерація шести звітів до лабораторних робіт WorkNest."""

import os
import re
from docx import Document
from docx.shared import Pt, Cm, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(BASE, "Скріншоти")
OUT = os.path.join(BASE, "Звіти")
os.makedirs(OUT, exist_ok=True)

TEXT_WIDTH_CM = 17.0
MAX_FIG_HEIGHT_CM = 19.0


# ----------------------------------------------------------------------------
# Базове форматування
# ----------------------------------------------------------------------------

def set_run_font(run, size=12, bold=False, italic=False, name="Times New Roman", color=None):
    run.font.name = name
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)
    if color:
        run.font.color.rgb = RGBColor(*color)


def setup_document(title):
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(1.5)
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)

    style = doc.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(12)
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), "Times New Roman")

    pf = style.paragraph_format
    pf.line_spacing = 1.5
    pf.space_after = Pt(0)
    pf.first_line_indent = Cm(1.25)
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    # Номер сторінки у нижньому колонтитулі
    footer = section.footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fp.paragraph_format.first_line_indent = Cm(0)
    run = fp.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)
    set_run_font(run, 10)

    doc.core_properties.title = title
    doc.core_properties.author = "Марцінко Назарій Іванович"
    doc.core_properties.subject = "Лабораторні роботи з веб-програмування"
    return doc


def add_rich(paragraph, text, size=12, bold=False, italic=False):
    parts = re.split(r"(\*\*.*?\*\*|`[^`]*`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size=size, bold=True, italic=italic)
        elif part.startswith("`") and part.endswith("`") and len(part) > 1:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=max(8.5, size - 1.2), bold=False, italic=False, name="Courier New")
            rpr = run._element.get_or_add_rPr()
            shd = OxmlElement("w:shd")
            shd.set(qn("w:val"), "clear")
            shd.set(qn("w:color"), "auto")
            shd.set(qn("w:fill"), "F1F1EC")
            rpr.append(shd)
        else:
            run = paragraph.add_run(part)
            set_run_font(run, size=size, bold=bold, italic=italic)


def p(doc, text, bold=False, italic=False, align=None, indent=True, size=12,
      space_before=0, space_after=0):
    para = doc.add_paragraph()
    para.paragraph_format.first_line_indent = Cm(1.25 if indent else 0)
    para.paragraph_format.space_before = Pt(space_before)
    para.paragraph_format.space_after = Pt(space_after)
    para.paragraph_format.line_spacing = 1.5
    if align is not None:
        para.alignment = align
    else:
        para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY if indent else WD_ALIGN_PARAGRAPH.LEFT
    add_rich(para, text, size=size, bold=bold, italic=italic)
    return para


def heading(doc, text, level=1):
    para = doc.add_paragraph()
    para.paragraph_format.first_line_indent = Cm(0)
    para.paragraph_format.space_before = Pt(16 if level == 1 else 10)
    para.paragraph_format.space_after = Pt(6)
    para.paragraph_format.keep_with_next = True
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = para.add_run(text)
    set_run_font(run, size=14 if level == 1 else 12.5, bold=True)
    return para


def bullet(doc, text, size=12):
    para = doc.add_paragraph(style="List Bullet")
    para.paragraph_format.first_line_indent = Cm(0)
    para.paragraph_format.left_indent = Cm(1.0)
    para.paragraph_format.line_spacing = 1.5
    para.paragraph_format.space_after = Pt(0)
    para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    add_rich(para, text, size=size)
    return para


def caption_table(doc, number, text):
    para = doc.add_paragraph()
    para.paragraph_format.first_line_indent = Cm(0)
    para.paragraph_format.space_before = Pt(8)
    para.paragraph_format.space_after = Pt(4)
    para.paragraph_format.keep_with_next = True
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = para.add_run(f"Таблиця {number}. {text}")
    set_run_font(run, size=11, italic=True)
    return para


def shade_cell(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tc_pr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for tag, value in (("top", top), ("bottom", bottom), ("start", left), ("end", right)):
        node = OxmlElement(f"w:{tag}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tc_pr.append(mar)


def table(doc, headers, rows, widths=None, font_size=10, align_center=False):
    tbl = doc.add_table(rows=1, cols=len(headers))
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    if widths is None:
        widths = [TEXT_WIDTH_CM / len(headers)] * len(headers)


    hdr = tbl.rows[0]
    tr_pr = hdr._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)

    for i, text in enumerate(headers):
        cell = hdr.cells[i]
        cell.width = Cm(widths[i])
        cell.text = ""
        para = cell.paragraphs[0]
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.first_line_indent = Cm(0)
        para.paragraph_format.line_spacing = 1.0
        run = para.add_run(text)
        set_run_font(run, size=font_size, bold=True)
        shade_cell(cell, "E9EFEC")
        set_cell_margins(cell)

    for row in rows:
        cells = tbl.add_row().cells
        for i, value in enumerate(row):
            cell = cells[i]
            cell.width = Cm(widths[i])
            cell.text = ""
            para = cell.paragraphs[0]
            para.paragraph_format.first_line_indent = Cm(0)
            para.paragraph_format.line_spacing = 1.0
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER if (align_center or i == 0) else WD_ALIGN_PARAGRAPH.LEFT
            add_rich(para, str(value), size=font_size)
            set_cell_margins(cell)

    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return tbl


def code_block(doc, text):
    para = doc.add_paragraph()
    para.paragraph_format.first_line_indent = Cm(0)
    para.paragraph_format.left_indent = Cm(0.3)
    para.paragraph_format.right_indent = Cm(0.3)
    para.paragraph_format.line_spacing = 1.0
    para.paragraph_format.space_before = Pt(6)
    para.paragraph_format.space_after = Pt(8)
    para.paragraph_format.keep_together = True
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT

    p_pr = para._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F4F5F2")
    p_pr.append(shd)

    borders = OxmlElement("w:pBdr")
    for side in ("top", "left", "bottom", "right"):
        b = OxmlElement(f"w:{side}")
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), "4")
        b.set(qn("w:space"), "4")
        b.set(qn("w:color"), "D8D3C8")
        borders.append(b)
    p_pr.append(borders)

    lines = text.split("\n")
    for i, line in enumerate(lines):
        if i:
            br_run = para.add_run()
            br_run.add_break()
            set_run_font(br_run, size=9, name="Courier New")
        run = para.add_run(line if line else " ")
        set_run_font(run, size=9, name="Courier New")
    return para


def figure(doc, filename, caption, max_width_cm=15.5, max_height_cm=MAX_FIG_HEIGHT_CM):
    path = os.path.join(SHOTS, filename)
    if not os.path.exists(path):
        p(doc, f"[Рисунок відсутній: {filename}]", italic=True)
        return
    with Image.open(path) as img:
        w, h = img.size
    width_cm = max_width_cm
    if h / w * width_cm > max_height_cm:
        width_cm = max_height_cm * w / h

    para = doc.add_paragraph()
    para.paragraph_format.first_line_indent = Cm(0)
    para.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.space_before = Pt(8)
    para.paragraph_format.space_after = Pt(2)
    para.paragraph_format.keep_with_next = True
    run = para.add_run()
    run.add_picture(path, width=Cm(width_cm))

    cap = doc.add_paragraph()
    cap.paragraph_format.first_line_indent = Cm(0)
    cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(10)
    run = cap.add_run(caption)
    set_run_font(run, size=11, italic=True)


def cover(doc, lab_no, theme, meta, tasks):
    lines = [
        "Платформа бронювання робочих місць у коворкінгу «WorkNest»",
        f"Лабораторна робота № {lab_no}",
        "Студента групи КН-2427Б",
        "Марцінка Назарія Івановича",
    ]
    for line in lines:
        para = doc.add_paragraph()
        para.paragraph_format.first_line_indent = Cm(0)
        para.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.line_spacing = 1.5
        run = para.add_run(line)
        set_run_font(run, size=12, italic=True)

    doc.add_paragraph()
    p(doc, f"**Тема:** {theme}", indent=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY)
    p(doc, f"**Мета роботи:** {meta}", indent=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_before=6)
    p(doc, "**Завдання:**", indent=False, space_before=6)
    for task in tasks:
        bullet(doc, task)
    doc.add_paragraph()


# ----------------------------------------------------------------------------
# Лабораторна робота 1
# ----------------------------------------------------------------------------

def lab1(doc):
    cover(
        doc, 1,
        "проєктування моделі даних платформи бронювання робочих місць у коворкінгу «WorkNest»",
        "створити реляційну модель даних для платформи бронювання робочих місць, "
        "описати сутності, зв’язки та обмеження цілісності, реалізувати модель засобами "
        "Express.js і Sequelize та наповнити базу даних тестовими записами.",
        [
            "проаналізувати предметну область і визначити склад таблиць;",
            "обрати фреймворк, ORM і СУБД та обґрунтувати вибір;",
            "спроєктувати логічну й фізичну модель даних;",
            "реалізувати SQL-схему та ORM-моделі Sequelize зі зв’язками;",
            "наповнити базу даних тестовими даними й перевірити вибірку через серверний маршрут.",
        ],
    )

    heading(doc, "1. Обґрунтування індивідуальної теми")
    p(doc, "Темою індивідуального завдання обрано **платформу бронювання робочих місць у коворкінгу «WorkNest»**. "
           "Предметна область охоплює кілька локацій коворкінгу, довідники типів просторів і зручностей, "
           "погодинне бронювання робочих місць, оплату та відгуки відвідувачів. Така тема є достатньо змістовною "
           "для побудови повноцінної моделі даних, але не перевантажена надлишковими бізнес-процесами.")
    p(doc, "Складність моделі зумовлена наявністю зв’язку «багато-до-багатьох» між робочими місцями та зручностями, "
           "зв’язку «один-до-одного» між бронюванням і оплатою, трьох рольових категорій користувачів, "
           "а також бізнес-правила перевірки перетину бронювань. Це дає змогу продемонструвати типові прийоми "
           "реляційного моделювання, не створюючи штучної складності.")

    heading(doc, "2. Вибір програмного стеку")
    p(doc, "Для реалізації обрано **Node.js + Express.js + Sequelize + PostgreSQL**. Express.js є мінімалістичним "
           "і прозорим фреймворком: він не нав’язує структуру проєкту та дає змогу послідовно показати маршрутизацію, "
           "контролери, представлення й middleware. Sequelize забезпечує декларативне описання моделей, асоціацій, "
           "валідацію на рівні ORM і зручну роботу з транзакціями.")
    p(doc, "PostgreSQL обрано через надійну підтримку зовнішніх ключів, CHECK-обмежень, унікальних індексів "
           "та типу TIMESTAMPTZ, що важливо для коректного зберігання часу бронювання. Серед альтернатив "
           "Sails.js, Hapi, Feathers.js і LoopBack є більш «батарейковими» або орієнтованими на іншу архітектуру, "
           "а Prisma, TypeORM і Bookshelf — іншими підходами до роботи з моделями. Вибір Express.js і Sequelize "
           "найкраще відповідає навчальній меті: усі рівні застосунку залишаються видимими та контрольованими.")

    heading(doc, "3. Предметна область і склад даних")
    p(doc, "У системі виділено дев’ять основних таблиць. Довідники описують локації, типи просторів і зручності; "
           "таблиця workspaces зберігає конкретні робочі місця; users — облікові записи з ролями; bookings — "
           "бронювання; payments — оплату; reviews — відгуки; workspace_amenities реалізує зв’язок "
           "«багато-до-багатьох».")
    caption_table(doc, 1, "Склад таблиць бази даних WorkNest")
    table(doc,
          ["Таблиця", "Призначення", "Ключові поля"],
          [
              ["locations", "Локації (філії) коворкінгу", "LocationID, Name, City, Address, IsActive"],
              ["workspace_types", "Довідник типів просторів", "TypeID, TypeName"],
              ["amenities", "Довідник зручностей", "AmenityID, AmenityName"],
              ["workspaces", "Робочі місця, доступні для бронювання", "WorkspaceID, LocationID, TypeID, Capacity, PricePerHour, Status"],
              ["workspace_amenities", "Зв’язок робочих місць і зручностей", "WorkspaceID, AmenityID"],
              ["users", "Користувачі та ролі", "UserID, FullName, Email, PasswordHash, Role, LocationID"],
              ["bookings", "Бронювання просторів", "BookingID, UserID, WorkspaceID, StartTime, EndTime, Status, TotalPrice"],
              ["payments", "Оплата бронювань", "PaymentID, BookingID, Amount, Method, Status, PaidAt"],
              ["reviews", "Відгуки відвідувачів", "ReviewID, UserID, WorkspaceID, Rating, Comment"],
          ],
          widths=[4.0, 6.0, 7.0], font_size=9.5)

    heading(doc, "4. Логічна модель даних")
    p(doc, "Між таблицями встановлено такі зв’язки:")
    for item in [
        "**locations → workspaces** — одна локація містить багато робочих місць (1:N);",
        "**workspace_types → workspaces** — один тип використовується багатьма просторами (1:N);",
        "**workspaces ↔ amenities** — багато-до-багатьох через таблицю workspace_amenities;",
        "**users → bookings** — один відвідувач має багато бронювань (1:N);",
        "**workspaces → bookings** — одне робоче місце має багато бронювань у різні проміжки часу (1:N);",
        "**bookings → payments** — одне бронювання має не більше однієї оплати (1:1);",
        "**users → reviews** і **workspaces → reviews** — відгуки прив’язані до автора й простору;",
        "**locations → users** — менеджер закріплюється за однією локацією (1:N, необов’язковий зв’язок).",
    ]:
        bullet(doc, item)
    p(doc, "Унікальність забезпечено для email користувача, назв типів і зручностей, пари «автор — простір» "
           "у відгуках і для BookingID в оплатах. Перевірки CHECK обмежують місткість діапазоном 1–100, "
           "ціну та суму — невід’ємними значеннями, оцінку — діапазоном 1–5, а час завершення бронювання "
           "має бути пізнішим за час початку.")

    heading(doc, "5. Фізична модель у PostgreSQL")
    p(doc, "Схема створюється SQL-скриптом `sql.sql`. Для часу бронювання використано тип TIMESTAMPTZ, "
           "а на початку сесії встановлено часовий пояс Europe/Kyiv, щоб тестові дані й подальші запити "
           "однаково трактували місцевий час. Нижче наведено фрагмент схеми.")
    code_block(doc, """CREATE TABLE locations (
    "LocationID"   SERIAL PRIMARY KEY,
    "Name"         VARCHAR(150) NOT NULL,
    "City"         VARCHAR(100) NOT NULL,
    "Address"      VARCHAR(255) NOT NULL,
    "Phone"        VARCHAR(20),
    "Description"  TEXT,
    "IsActive"     BOOLEAN NOT NULL DEFAULT TRUE,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE workspaces (
    "WorkspaceID"  SERIAL PRIMARY KEY,
    "LocationID"   INT NOT NULL REFERENCES locations("LocationID") ON DELETE CASCADE,
    "TypeID"       INT NOT NULL REFERENCES workspace_types("TypeID") ON DELETE RESTRICT,
    "Name"         VARCHAR(150) NOT NULL,
    "Capacity"     INT NOT NULL CHECK ("Capacity" BETWEEN 1 AND 100),
    "PricePerHour" NUMERIC(10,2) NOT NULL CHECK ("PricePerHour" >= 0),
    "Status"       VARCHAR(20) NOT NULL DEFAULT 'available'
                   CHECK ("Status" IN ('available', 'maintenance', 'hidden')),
    "Description"  TEXT,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE bookings (
    "BookingID"    SERIAL PRIMARY KEY,
    "UserID"       INT NOT NULL REFERENCES users("UserID") ON DELETE CASCADE,
    "WorkspaceID"  INT NOT NULL REFERENCES workspaces("WorkspaceID") ON DELETE CASCADE,
    "StartTime"    TIMESTAMPTZ NOT NULL,
    "EndTime"      TIMESTAMPTZ NOT NULL,
    "Status"       VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK ("Status" IN ('pending', 'confirmed', 'cancelled', 'completed')),
    "TotalPrice"   NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK ("TotalPrice" >= 0),
    "Comment"      TEXT,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ("EndTime" > "StartTime")
);""")

    heading(doc, "6. ORM-моделі Sequelize")
    p(doc, "Кожна таблиця описана окремим файлом у каталозі `src/models`. Моделі містять типи полів, "
           "значення за замовчуванням і ті самі обмеження, що й SQL-схема. У `models/index.js` зібрано "
           "асоціації з псевдонімами, які використовуються в контролерах і шаблонах.")
    code_block(doc, """// src/models/Booking.js (фрагмент)
export const Booking = sequelize.define('bookings', {
  BookingID: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  UserID: { type: DataTypes.INTEGER, allowNull: false },
  WorkspaceID: { type: DataTypes.INTEGER, allowNull: false },
  StartTime: { type: DataTypes.DATE, allowNull: false },
  EndTime: { type: DataTypes.DATE, allowNull: false },
  Status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'pending',
    validate: { isIn: [['pending', 'confirmed', 'cancelled', 'completed']] }
  },
  TotalPrice: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0,
    validate: { min: 0 }
  },
  Comment: { type: DataTypes.TEXT, allowNull: true }
}, { indexes: [{ fields: ['UserID'] }, { fields: ['WorkspaceID'] }, { fields: ['StartTime'] }] });

// src/models/index.js (фрагмент)
Workspace.belongsToMany(Amenity, {
  through: WorkspaceAmenity,
  foreignKey: 'WorkspaceID',
  otherKey: 'AmenityID',
  as: 'Amenities'
});
Booking.belongsTo(User, { foreignKey: 'UserID', as: 'User' });
Booking.belongsTo(Workspace, { foreignKey: 'WorkspaceID', as: 'Workspace' });
Booking.hasOne(Payment, { foreignKey: 'BookingID', as: 'Payment' });
Location.hasMany(User, { foreignKey: 'LocationID', as: 'Managers' });""")

    heading(doc, "7. Наповнення бази даних")
    p(doc, "Скрипт `sql.sql` створює 2 локації, 4 типи просторів, 6 зручностей, 8 робочих місць, "
           "5 користувачів, 7 бронювань, 5 оплат і 3 відгуки. Паролі демонстраційних користувачів "
           "збережено у вигляді bcrypt-хешів. Тестові облікові записи: `admin@worknest.ua / admin123`, "
           "`manager@worknest.ua / manager123`, `visitor@worknest.ua / visitor123`.")
    p(doc, "Для перевірки моделі реалізовано демонстраційний маршрут `GET /api/workspaces`, який повертає "
           "робочі місця разом із локацією, типом і зручностями, та головну сторінку з таблицею просторів. "
           "Запуск виконується командами `npm install` і `npm start` після застосування SQL-скрипта.")
    figure(doc, "Лаб1-таблиця.jpeg", "Рис. 1.1. Головна сторінка демонстраційного застосунку з даними моделі")

    heading(doc, "8. Висновки")
    p(doc, "У лабораторній роботі спроєктовано реляційну модель даних платформи бронювання робочих місць. "
           "Визначено дев’ять таблиць, зв’язки 1:N, 1:1 та M:N, обмеження цілісності й унікальності. "
           "Модель реалізовано SQL-схемою PostgreSQL і ORM-моделями Sequelize з асоціаціями та валідацією. "
           "Створена структура є основою для наступних лабораторних робіт: контролерів, представлень, "
           "форм, авторизації та REST API.")


# ----------------------------------------------------------------------------
# Лабораторна робота 2
# ----------------------------------------------------------------------------

def lab2(doc):
    cover(
        doc, 2,
        "створення контролерів і представлень платформи «WorkNest» із використанням шаблонізатора Nunjucks",
        "реалізувати серверну маршрутизацію, контролери та HTML-представлення для перегляду локацій, "
        "робочих місць, їхніх деталей і бронювань, забезпечивши повторне використання макетів і фільтрів.",
        [
            "розділити застосунок на маршрути, контролери, моделі та представлення;",
            "обрати шаблонізатор і обґрунтувати вибір;",
            "реалізувати головну сторінку, каталог локацій і робочих місць;",
            "реалізувати сторінки деталей із пов’язаними даними та відгуками;",
            "додати фільтрацію каталогу й форматування дат, грошей і статусів.",
        ],
    )

    heading(doc, "1. Архітектура застосунку")
    p(doc, "Застосунок побудовано за схемою MVC: маршрут приймає HTTP-запит, контролер звертається до моделей "
           "Sequelize, готує дані та передає їх у шаблон Nunjucks. Шаблон формує HTML на сервері. "
           "Такий поділ спрощує тестування й подальше додавання авторизації та захищених розділів.")
    caption_table(doc, 1, "Структура шарів застосунку")
    table(doc,
          ["Шар", "Файли", "Відповідальність"],
          [
              ["Маршрути", "src/routes/index.js", "Зіставлення URL і HTTP-методів із контролерами"],
              ["Контролери", "src/controllers/*.js", "Вибірка даних, фільтрація, підготовка контексту"],
              ["Моделі", "src/models/*.js", "Опис таблиць, полів, зв’язків і валідація"],
              ["Представлення", "src/views/**/*.njk", "HTML-розмітка, макети, партіали, цикли"],
              ["Стилі", "src/public/css/style.css", "Оформлення інтерфейсу та адаптивність"],
          ],
          widths=[3.2, 5.5, 8.3])

    heading(doc, "2. Вибір шаблонізатора")
    p(doc, "Для серверного рендерингу обрано **Nunjucks**. Він підтримує успадкування шаблонів, блоки, "
           "макроси, автоматичне екранування та власні фільтри, а його синтаксис близький до Twig. "
           "Це дає змогу винести спільний каркас сторінки в `layout.njk`, а картки просторів — в окремий партіал.")
    caption_table(doc, 2, "Порівняння шаблонізаторів")
    table(doc,
          ["Шаблонізатор", "Переваги", "Недоліки", "Рішення"],
          [
              ["Pug", "Компактний синтаксис, макети", "Незвичний формат, чутливий до відступів", "Не обрано"],
              ["EJS", "Мінімальний поріг входу", "Змішує JavaScript і розмітку, складніше читати", "Не рекомендовано"],
              ["Handlebars", "Logic-less, зрозумілі партіали", "Для фільтрів потрібні додаткові хелпери", "Альтернатива"],
              ["Nunjucks", "Успадкування, макроси, фільтри, autoescape", "Потрібне налаштування середовища", "Обрано"],
          ],
          widths=[3.2, 5.4, 5.6, 2.8], font_size=9.5)

    heading(doc, "3. Маршрутизація та контролери")
    p(doc, "Публічна частина містить шість основних маршрутів. Кожен маршрут викликає відповідну функцію "
           "контролера, а той повертає або відрендерений шаблон, або JSON для демонстраційного API.")
    caption_table(doc, 3, "Основні маршрути публічної частини")
    table(doc,
          ["Метод і URL", "Контролер", "Шаблон", "Призначення"],
          [
              ["GET /", "homeController.index", "home.njk", "Головна сторінка, статистика, добірка просторів"],
              ["GET /locations", "locationController.index", "locations/index.njk", "Перелік локацій"],
              ["GET /locations/:id", "locationController.show", "locations/show.njk", "Локація та її простори"],
              ["GET /workspaces", "workspaceController.index", "workspaces/index.njk", "Каталог із фільтрами"],
              ["GET /workspaces/:id", "workspaceController.show", "workspaces/show.njk", "Деталі простору та відгуки"],
              ["GET /bookings", "bookingController.index", "bookings/index.njk", "Розклад бронювань"],
          ],
          widths=[4.6, 5.0, 4.2, 3.2], font_size=9.5)

    p(doc, "Контролер каталогу приймає параметри `q`, `location`, `type` і `capacity`, формує умову `where` "
           "з операторами Sequelize та завантажує пов’язані локації, типи й зручності. Це приклад типової "
           "серверної фільтрації без клієнтського JavaScript.")
    code_block(doc, """// src/controllers/workspaceController.js (фрагмент)
const where = { Status: 'available' };
if (q) where.Name = { [Op.iLike]: `%${q.trim()}%` };
if (location) where.LocationID = Number(location);
if (type) where.TypeID = Number(type);
if (capacity) where.Capacity = { [Op.gte]: Number(capacity) };

const workspaces = await Workspace.findAll({
  where,
  include: [
    { model: Location, as: 'Location' },
    { model: WorkspaceType, as: 'Type' },
    { model: Amenity, as: 'Amenities', through: { attributes: [] } }
  ],
  order: [['PricePerHour', 'ASC']]
});
res.render('workspaces/index.njk', { workspaces, locations, types, filters });""")

    heading(doc, "4. Представлення та макети")
    p(doc, "Спільний каркас `layout.njk` містить шапку з навігацією, підвал і блок `content`. "
           "Сторінки успадковують його директивою `{% extends \"layout.njk\" %}`. Картка робочого місця "
           "винесена в партіал `partials/workspace-card.njk` і використовується на головній сторінці, "
           "у каталозі та на сторінці локації.")
    code_block(doc, """{# src/views/partials/workspace-card.njk #}
<article class="card">
  <div class="card-top">
    <div>
      <div class="eyebrow">{{ workspace.Type.TypeName }}</div>
      <h3><a href="/workspaces/{{ workspace.WorkspaceID }}">{{ workspace.Name }}</a></h3>
    </div>
    <div class="price">{{ workspace.PricePerHour | money }}<small>/год</small></div>
  </div>
  <div class="meta">
    <span>{{ workspace.Location.City }} · {{ workspace.Location.Name }}</span>
    <span>до {{ workspace.Capacity }} осіб</span>
  </div>
  <p class="desc">{{ workspace.Description | truncate(105) }}</p>
  <div class="chips">
    {% for amenity in workspace.Amenities %}
      {% if loop.index <= 3 %}<span class="chip">{{ amenity.AmenityName }}</span>{% endif %}
    {% endfor %}
  </div>
  <a class="btn btn-secondary btn-sm" href="/workspaces/{{ workspace.WorkspaceID }}">Детальніше</a>
</article>""")
    p(doc, "У конфігурації Nunjucks зареєстровано фільтри `money`, `date`, `datetime`, `statusLabel`, "
           "`stars` та `initial`. Вони централізують форматування й не дублюють логіку в шаблонах. "
           "Наприклад, `statusLabel` перетворює службове значення `available` на «Доступне», "
           "а `money` — на рядок із двома знаками після коми та позначенням гривні.")

    heading(doc, "5. Результати")
    p(doc, "Головна сторінка показує статистику, найближчі вільні простори, добірку карток і локації. "
           "Каталог підтримує пошук за назвою, фільтр за локацією, типом і місткістю. Сторінка деталей "
           "містить опис, зручності, вартість, інформацію про локацію та відгуки з середньою оцінкою.")
    figure(doc, "Лаб2-головна.jpeg", "Рис. 2.1. Головна сторінка платформи WorkNest")
    figure(doc, "Лаб2-каталог.jpeg", "Рис. 2.2. Каталог робочих місць із серверними фільтрами")
    figure(doc, "Лаб2-деталі.jpeg", "Рис. 2.3. Сторінка деталей робочого місця та відгуків")

    heading(doc, "6. Висновки")
    p(doc, "У роботі реалізовано контролери та представлення для публічної частини платформи. "
           "Застосунок розділено на маршрути, контролери, моделі й шаблони; Nunjucks забезпечив "
           "успадкування макетів, партіали та фільтри. Серверна фільтрація й підготовка даних у контролерах "
           "дозволили уникнути дублювання логіки в шаблонах і створили основу для форм редагування.")


# ----------------------------------------------------------------------------
# Лабораторна робота 3
# ----------------------------------------------------------------------------

def lab3(doc):
    cover(
        doc, 3,
        "створення форм редагування таблиць і серверна валідація даних у платформі «WorkNest»",
        "реалізувати форми створення, редагування та видалення записів для всіх таблиць системи, "
        "забезпечити перевірку даних виключно на сервері та не використовувати HTML-атрибут required.",
        [
            "побудувати універсальний механізм опису ресурсів і полів;",
            "реалізувати CRUD-контролери для восьми довідників і таблиці зв’язку;",
            "створити серверний рушій валідації зі зрозумілими повідомленнями;",
            "перевірити унікальність, зовнішні ключі, перетин бронювань і бізнес-правила;",
            "реалізувати форми без атрибута required і з підсвічуванням помилок.",
        ],
    )

    heading(doc, "1. Підхід до форм і CRUD")
    p(doc, "Усі таблиці редагуються через спільний адміністративний розділ `/admin`. Щоб не дублювати "
           "вісім майже однакових контролерів, створено реєстр ресурсів `config/resources.js`. Для кожного "
           "ресурсу описано модель, назву, поля, типи полів, правила валідації, параметри випадаючих списків "
           "та додаткові перевірки. Універсальний контролер `lib/crud.js` за цим описом формує список, "
           "форму, створює, оновлює й видаляє записи.")
    caption_table(doc, 1, "Ресурси, доступні для редагування")
    table(doc,
          ["Ресурс", "Таблиця", "Основні поля", "Ключові перевірки"],
          [
              ["Локації", "locations", "Name, City, Address, Phone, IsActive", "обов’язкові поля, довжина, телефон"],
              ["Типи просторів", "workspace_types", "TypeName, Description", "унікальна назва"],
              ["Зручності", "amenities", "AmenityName, Description", "унікальна назва"],
              ["Робочі місця", "workspaces", "Name, LocationID, TypeID, Capacity, PricePerHour, Status, AmenityIDs", "існування локації й типу, ціна, місткість, унікальність у локації, M:N"],
              ["Користувачі", "users", "FullName, Email, Password, Role, LocationID, Phone", "email, унікальність, пароль, роль, локація менеджера"],
              ["Бронювання", "bookings", "UserID, WorkspaceID, StartTime, EndTime, Status", "час, перетин, існування користувача й простору, сума"],
              ["Оплати", "payments", "BookingID, Amount, Method, Status, PaidAt", "унікальність бронювання, сума, статус"],
              ["Відгуки", "reviews", "UserID, WorkspaceID, Rating, Comment", "оцінка 1–5, унікальна пара"],
          ],
          widths=[3.2, 3.4, 6.2, 4.2], font_size=9)

    heading(doc, "2. Серверна валідація")
    p(doc, "Валідація виконується після нормалізації значень із тіла запиту. Кожне поле має набір правил: "
           "`required`, `len:min,max`, `int`, `num`, `min`, `max`, `email`, `phone`, `in`, `date`. "
           "Порожні необов’язкові рядки перетворюються на `null`, числа — на `Number`, дати — на `Date`. "
           "Після статичних правил виконуються ресурсні перевірки, які звертаються до бази даних.")
    caption_table(doc, 2, "Правила серверної валідації")
    table(doc,
          ["Правило", "Призначення", "Приклад повідомлення"],
          [
              ["required", "Поле не може бути порожнім", "Назва простору: поле є обов’язковим"],
              ["len:min,max", "Довжина рядка", "Максимальна довжина — 150 символів"],
              ["int / num", "Ціле або дробове число", "Місткість: введіть ціле число"],
              ["min / max", "Межі числового значення", "Ціна: значення не може бути меншим за 0"],
              ["email / phone", "Формат пошти або телефону", "Некоректна адреса електронної пошти"],
              ["in:a|b|c", "Значення зі списку", "Статус: недопустиме значення"],
              ["date", "Коректність дати", "Початок: некоректна дата"],
          ],
          widths=[3.0, 6.0, 8.0], font_size=9.5)
    code_block(doc, """// src/lib/validation.js (фрагмент)
export function validateValues(fields, values) {
  const errors = {};
  for (const field of fields) {
    for (const rule of field.rules || []) {
      const message = checkRule(rule, values[field.name], field.label);
      if (message) { errors[field.name] = message; break; }
    }
  }
  return errors;
}

// src/config/resources.js — опис полів робочого місця
{ name: 'Capacity', label: 'Місткість, осіб', type: 'number',
  rules: ['required', 'int', 'min:1', 'max:100'] },
{ name: 'PricePerHour', label: 'Ціна за годину, грн', type: 'number',
  rules: ['required', 'num', 'min:0', 'max:100000'] }""")

    heading(doc, "3. Універсальний CRUD-контролер")
    p(doc, "Для кожного ресурсу автоматично реєструються шість маршрутів: список, форма створення, "
           "створення, форма редагування, оновлення та видалення. Оновлення виконується методом PUT, "
           "який передається з HTML-форми через `method-override` і прихований параметр `_method=PUT`.")
    table(doc,
          ["Метод", "Маршрут", "Дія"],
          [
              ["GET", "/admin/:resource", "Список записів"],
              ["GET", "/admin/:resource/new", "Форма створення"],
              ["POST", "/admin/:resource", "Створення запису"],
              ["GET", "/admin/:resource/:id/edit", "Форма редагування"],
              ["PUT", "/admin/:resource/:id", "Оновлення запису"],
              ["POST", "/admin/:resource/:id/delete", "Видалення запису"],
          ],
          widths=[2.5, 8.0, 6.5], font_size=10)
    p(doc, "Якщо валідація не пройдена, сервер повертає статус 422, повторно рендерить форму з уже "
           "введеними значеннями та показує повідомлення біля кожного проблемного поля. Успішні операції "
           "супроводжуються flash-повідомленням і перенаправленням на список.")

    heading(doc, "4. Спеціальні бізнес-правила")
    p(doc, "Окрім типових перевірок, реалізовано правила предметної області:")
    for item in [
        "**унікальність** назв типів, зручностей, email користувача, пари «автор — простір» і оплати для бронювання;",
        "**унікальність назви робочого місця в межах локації**;",
        "**перевірка зовнішніх ключів** для локації, типу, користувача, простору й бронювання;",
        "**перетин бронювань**: для статусів pending і confirmed новий інтервал не може перетинатися з наявним;",
        "**автоматичний розрахунок суми** бронювання за кількістю годин і ціною простору;",
        "**автоматична дата оплати** під час встановлення статусу paid;",
        "**збереження зв’язку M:N** зі зручностями через `setAmenities` після створення або редагування простору;",
        "**хешування пароля** bcrypt і заборона зберігати пароль у відкритому вигляді.",
    ]:
        bullet(doc, item)
    code_block(doc, """// Перевірка перетину бронювань (src/config/resources.js)
const conflict = await Booking.findOne({
  where: {
    WorkspaceID: values.WorkspaceID,
    ...(id ? { BookingID: { [Op.ne]: id } } : {}),
    Status: { [Op.in]: ['pending', 'confirmed'] },
    StartTime: { [Op.lt]: end },
    EndTime: { [Op.gt]: start }
  }
});
if (conflict) {
  errors.StartTime = 'Цей простір уже заброньовано на обраний проміжок часу';
}""")

    heading(doc, "5. Форми без атрибута required")
    p(doc, "У шаблоні `admin/form.njk` жодне поле не має атрибута `required` і форма має `novalidate`. "
           "Це зроблено навмисно: перевірка повинна виконуватися на сервері, щоб її не можна було обійти "
           "вимкненням JavaScript або зміною HTML. Помилки передаються в шаблон як об’єкт `errors`, "
           "а поле отримує клас `is-invalid`.")
    code_block(doc, """<form class="form-card" method="post" action="{{ formAction }}" novalidate>
  <div class="form-grid">
    {% for field in fields %}
      <div class="field {{ 'full' if field.full }}">
        <label for="{{ field.name }}">{{ field.label }}</label>

        {% if field.type == 'textarea' %}
          <textarea id="{{ field.name }}" name="{{ field.name }}"
            class="{{ 'is-invalid' if errors[field.name] else '' }}">{{ field.value or '' }}</textarea>
        {% elif field.type == 'select' %}
          <select id="{{ field.name }}" name="{{ field.name }}">...</select>
        {% else %}
          <input type="{{ field.type }}" id="{{ field.name }}" name="{{ field.name }}"
            value="{{ field.value if field.value is not none else '' }}">
        {% endif %}

        {% if errors[field.name] %}
          <div class="field-error">{{ errors[field.name] }}</div>
        {% endif %}
      </div>
    {% endfor %}
  </div>
  <button class="btn btn-primary" type="submit">Зберегти</button>
</form>""")

    heading(doc, "6. Результати")
    p(doc, "Адміністративна панель містить зведену статистику та посилання на всі довідники. "
           "Форма робочого місця об’єднує поля таблиці workspaces і вибір зручностей із таблиці зв’язку. "
           "На рисунку 3.2 показано результат відправлення порожньої назви: форма не збереглася, "
           "поле підсвічене, а сервер повернув конкретне повідомлення.")
    figure(doc, "Лаб3-панель.jpeg", "Рис. 3.1. Панель керування з доступом до всіх таблиць")
    figure(doc, "Лаб3-валідація.jpeg", "Рис. 3.2. Серверна валідація форми без атрибута required")

    heading(doc, "7. Висновки")
    p(doc, "У лабораторній роботі створено форми редагування для всіх таблиць системи та універсальний "
           "CRUD-механізм на основі реєстру ресурсів. Серверна валідація охоплює типи, довжини, формати, "
           "унікальність, зовнішні ключі та бізнес-правила. Форми не використовують HTML-атрибут required, "
           "тому всі перевірки дійсно виконуються на сервері.")


# ----------------------------------------------------------------------------
# Лабораторна робота 4
# ----------------------------------------------------------------------------

def lab4(doc):
    cover(
        doc, 4,
        "авторизація користувачів, рольова модель і захист маршрутів у платформі «WorkNest»",
        "реалізувати локальну авторизацію на базі Passport.js, три рольові категорії, реєстрацію "
        "відвідувачів і серверну перевірку доступу до захищених контролерів та дій.",
        [
            "підключити Passport.js зі стратегією passport-local;",
            "організувати сесії, серіалізацію користувача та безпечне зберігання паролів;",
            "створити рольову модель «адміністратор — менеджер — відвідувач»;",
            "захистити адміністративні маршрути та повертати сторінку 403;",
            "реалізувати вхід, реєстрацію, вихід і особистий кабінет.",
        ],
    )

    heading(doc, "1. Схема авторизації")
    p(doc, "Авторизація побудована на **Passport.js** зі стратегією **passport-local**. Користувач входить "
           "за email і паролем. Пароль зберігається у вигляді bcrypt-хеша, а під час входу порівнюється "
           "методом `bcrypt.compare`. Після успішного входу ідентифікатор користувача серіалізується в сесію, "
           "а на кожному запиті `deserializeUser` завантажує актуальний запис із бази разом із локацією менеджера.")
    code_block(doc, """// src/config/passport.js (фрагмент)
passport.use(new LocalStrategy(
  { usernameField: 'email', passwordField: 'password' },
  async (email, password, done) => {
    const user = await User.findOne({
      where: { Email: { [Op.iLike]: String(email).trim() } }
    });
    if (!user) return done(null, false, { message: 'Користувача не знайдено' });

    const matches = await bcrypt.compare(String(password), user.PasswordHash);
    if (!matches) return done(null, false, { message: 'Невірний пароль' });
    return done(null, user);
  }
));

passport.serializeUser((user, done) => done(null, user.UserID));
passport.deserializeUser(async (id, done) => {
  const user = await User.findByPk(id, {
    include: [{ model: Location, as: 'ManagerLocation' }]
  });
  done(null, user || false);
});""")

    heading(doc, "2. Рольова модель")
    p(doc, "У системі передбачено три ролі. Роль зберігається в полі `Role` таблиці users і перевіряється "
           "на сервері для кожного захищеного маршруту.")
    caption_table(doc, 1, "Ролі користувачів WorkNest")
    table(doc,
          ["Роль", "Призначення", "Основні можливості"],
          [
              ["Адміністратор", "Повний доступ до системи", "Усі довідники, користувачі, локації, простори, бронювання, оплати, відгуки"],
              ["Менеджер", "Керування просторами", "Робочі місця та бронювання; обмеження своєю локацією додається в лабораторній роботі 5"],
              ["Відвідувач", "Клієнт коворкінгу", "Перегляд каталогу, власний профіль і власні бронювання, відгуки"],
          ],
          widths=[3.2, 5.0, 8.8], font_size=9.5)

    heading(doc, "3. Захист маршрутів")
    p(doc, "Для перевірки доступу створено два middleware. `ensureAuthenticated` перевіряє наявність "
           "авторизованого користувача й перенаправляє на `/login`, зберігаючи початковий URL. "
           "`requireRole(...roles)` додатково перевіряє роль і повертає сторінку 403, якщо прав недостатньо. "
           "Для API передбачено JSON-відповіді 401 і 403.")
    code_block(doc, """// src/middleware/auth.js (фрагмент)
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      req.session.returnTo = req.originalUrl;
      return res.redirect('/login');
    }
    if (!roles.includes(req.user.Role)) {
      return res.status(403).render('errors/403.njk', {
        title: 'Доступ заборонено — WorkNest'
      });
    }
    return next();
  };
}

// src/routes/index.js
router.get('/profile', ensureAuthenticated, authController.profile);
router.get('/bookings', ensureAuthenticated, bookingController.index);
router.use('/admin', ensureAuthenticated,
  requireRole('admin', 'manager'), adminRouter);""")

    heading(doc, "4. Реєстрація та перевірка даних")
    p(doc, "Самостійно зареєструватися може лише відвідувач. Форма реєстрації перевіряє ПІБ, email, "
           "телефон, пароль і підтвердження пароля. Усі перевірки виконуються на сервері; HTML-атрибут "
           "`required` не використовується. Після створення облікового запису пароль хешується bcrypt, "
           "а користувач автоматично входить у систему.")
    caption_table(doc, 2, "Перевірки форми реєстрації")
    table(doc,
          ["Поле", "Перевірка"],
          [
              ["ПІБ", "обов’язкове, 5–255 символів"],
              ["Email", "обов’язковий, формат email, унікальність у базі"],
              ["Телефон", "необов’язковий, формат телефону"],
              ["Пароль", "обов’язковий, не менше 8 символів"],
              ["Підтвердження", "обов’язкове, має збігатися з паролем"],
          ],
          widths=[6.0, 11.0], font_size=10)

    heading(doc, "5. Розмежування доступу")
    p(doc, "Публічно доступні головна сторінка, каталог локацій і просторів, вхід і реєстрація. "
           "Для перегляду бронювань потрібен вхід. Відвідувач бачить лише власні бронювання; "
           "менеджер і адміністратор бачать розділ керування, але з різними правами: менеджер працює "
           "з робочими місцями та бронюваннями, адміністратор — з усіма довідниками й користувачами. "
           "Обмеження менеджера своєю локацією реалізується в лабораторній роботі 5. Спроба відвідувача "
           "відкрити `/admin` повертає 403, навіть якщо він вручну введе адресу.")
    caption_table(doc, 3, "Матриця доступу до основних розділів")
    table(doc,
          ["Розділ", "Відвідувач", "Менеджер", "Адміністратор"],
          [
              ["Каталог і деталі просторів", "Так", "Так", "Так"],
              ["Особистий профіль", "Так", "Так", "Так"],
              ["Список бронювань", "Лише власні", "Усі", "Усі"],
              ["Панель /admin", "Ні (403)", "Так", "Так"],
              ["Довідники та користувачі", "Ні", "Ні (403)", "Так"],
          ],
          widths=[6.4, 3.4, 3.4, 3.8], font_size=9.5)

    heading(doc, "6. Результати")
    p(doc, "Реалізовано сторінки входу й реєстрації, особистий кабінет із переліком власних бронювань "
           "та сторінку 403. Тестові облікові записи наведено в таблиці 4.4.")
    caption_table(doc, 4, "Тестові облікові записи")
    table(doc,
          ["Роль", "Логін", "Пароль"],
          [
              ["Адміністратор", "admin@worknest.ua", "admin123"],
              ["Менеджер", "manager@worknest.ua", "manager123"],
              ["Відвідувач", "visitor@worknest.ua", "visitor123"],
          ],
          widths=[5.0, 7.0, 5.0], font_size=10.5)
    figure(doc, "Лаб4-вхід.jpeg", "Рис. 4.1. Сторінка входу з демонстраційними обліковими записами")
    figure(doc, "Лаб4-профіль.jpeg", "Рис. 4.2. Особистий кабінет відвідувача")
    figure(doc, "Лаб4-403.jpeg", "Рис. 4.3. Сторінка «Доступ заборонено» для відвідувача")

    heading(doc, "7. Висновки")
    p(doc, "У роботі реалізовано локальну авторизацію на Passport.js, безпечне зберігання паролів і трирольову "
           "модель доступу. Захищені маршрути перевіряють авторизацію та роль на сервері, а не лише "
           "приховують посилання в інтерфейсі. Відвідувач отримав особистий кабінет, менеджер і адміністратор — "
           "доступ до панелі керування з різними повноваженнями.")


# ----------------------------------------------------------------------------
# Лабораторна робота 5
# ----------------------------------------------------------------------------

def lab5(doc):
    cover(
        doc, 5,
        "захищена область керування даними платформи «WorkNest» із рольовим обмеженням на рівні записів",
        "створити захищену область, у якій адміністратор керує всіма таблицями системи, "
        "а менеджер — лише робочими місцями та бронюваннями своєї локації; забезпечити перевірку "
        "прав на рівні окремих записів і цілісності зв’язків.",
        [
            "реалізувати панель керування зі статистикою та доступом до всіх таблиць;",
            "обмежити менеджера власною локацією на рівні вибірки та окремих дій;",
            "заборонити пряме відкриття чужих записів через URL;",
            "додати перевірки перед видаленням пов’язаних записів;",
            "перевірити роботу ролей на реальних сценаріях.",
        ],
    )

    heading(doc, "1. Структура захищеної області")
    p(doc, "Захищена область розташована за префіксом `/admin` і доступна лише авторизованим користувачам "
           "з ролями admin або manager. Панель містить зведену статистику, посилання на вісім ресурсів "
           "і останні бронювання. Кожен ресурс має список, форму створення, форму редагування та видалення. "
           "Таблиця workspace_amenities редагується не окремо, а через форму робочого місця, де зручності "
           "позначаються чекбоксами.")
    p(doc, "Для адміністратора доступні всі ресурси. Для менеджера перелік ресурсів обмежено робочими "
           "місцями та бронюваннями. Посилання на недоступні розділи не показуються, але головний захист "
           "виконується на сервері: кожен маршрут ресурсу має перевірку ролі, а кожна дія з конкретним "
           "записом — перевірку належності локації.")

    doc.add_page_break()
    heading(doc, "2. Матриця повноважень")
    caption_table(doc, 1, "Повноваження ролей у захищеній області")
    table(doc,
          ["Ресурс", "Адміністратор", "Менеджер", "Відвідувач"],
          [
              ["Локації", "CRUD", "—", "—"],
              ["Типи просторів", "CRUD", "—", "—"],
              ["Зручності", "CRUD", "—", "—"],
              ["Робочі місця", "CRUD усіх", "CRUD своєї локації", "—"],
              ["Користувачі", "CRUD", "—", "—"],
              ["Бронювання", "CRUD усіх", "CRUD своєї локації", "—"],
              ["Оплати", "CRUD", "—", "—"],
              ["Відгуки", "CRUD", "—", "—"],
          ],
          widths=[5.0, 4.0, 4.6, 3.4], font_size=9.5)
    p(doc, "Відвідувач не має доступу до розділу `/admin`; власні бронювання він переглядає "
           "в особистому кабінеті, який не входить до захищеної області керування.")

    heading(doc, "3. Обмеження менеджера на рівні записів")
    p(doc, "Для робочих місць і бронювань у реєстрі ресурсів визначено функції `scopeWhere`, `canManage` "
           "та `prepareForUser`. Перша обмежує список записами своєї локації, друга перевіряє конкретний "
           "запис перед редагуванням або видаленням, третя примусово встановлює локацію під час створення. "
           "Завдяки цьому навіть зміна прихованого поля `LocationID` у запиті не дозволяє менеджеру "
           "створити простір у чужій локації.")
    code_block(doc, """// src/config/resources.js — обмеження для робочих місць
async defaultsFor(user) {
  return user.Role === 'manager' ? { LocationID: user.LocationID } : {};
},
async prepareForUser(values, user) {
  if (user.Role === 'manager') values.LocationID = user.LocationID;
},
async scopeWhere(user) {
  return user.Role === 'manager' ? { LocationID: user.LocationID } : {};
},
async canManage(user, instance) {
  return user.Role === 'admin' ||
    Number(instance.LocationID) === Number(user.LocationID);
}""")
    p(doc, "Для бронювань список менеджера формується через підзапит: спочатку визначаються всі простори "
           "його локації, а потім бронювання з цими WorkspaceID. Перевірка окремого бронювання додатково "
           "завантажує простір і порівнює його LocationID із локацією менеджера.")

    heading(doc, "4. Перевірка цілісності перед видаленням")
    p(doc, "Перед видаленням записів система перевіряє, чи не посилаються на них інші дані. Якщо зв’язки "
           "існують, операція скасовується, а користувач отримує пояснення. Це запобігає випадковому "
           "знищенню локацій разом з усіма просторами та бронюваннями.")
    caption_table(doc, 2, "Перевірки перед видаленням")
    table(doc,
          ["Запис", "Що перевіряється", "Повідомлення"],
          [
              ["Локація", "наявність робочих місць", "Неможливо видалити локацію: до неї прив’язано робочих місць — N."],
              ["Тип простору", "використання у просторах", "Неможливо видалити тип: він використовується у N місцях."],
              ["Зручність", "зв’язки workspace_amenities", "Неможливо видалити зручність: вона призначена N місцям."],
              ["Робоче місце", "наявність бронювань", "Неможливо видалити простір: для нього є N бронювань."],
              ["Користувач", "власний акаунт і бронювання", "Не можна видалити власний запис або користувача з бронюваннями."],
          ],
          widths=[3.4, 5.4, 8.2], font_size=9)

    heading(doc, "5. Інтерфейс захищеної області")
    p(doc, "Панель менеджера показує лише його локацію, кількість її просторів, бронювань і оплат. "
           "У списку робочих місць відображаються тільки чотири простори WorkNest Поділ; простори "
           "львівської локації недоступні навіть за прямим посиланням — сервер повертає 403.")
    figure(doc, "Лаб5-менеджер.jpeg", "Рис. 5.1. Панель менеджера з даними лише своєї локації")
    figure(doc, "Лаб5-простір.jpeg", "Рис. 5.2. Список робочих місць, обмежений локацією менеджера")

    heading(doc, "6. Висновки")
    p(doc, "У лабораторній роботі створено захищену область керування даними. Адміністратор отримав "
           "повний CRUD-доступ до всіх таблиць, менеджер — лише до просторів і бронювань своєї локації, "
           "відвідувач — лише перегляд власних даних. Права перевіряються на сервері як для маршрутів, "
           "так і для окремих записів; додаткові перевірки цілісності захищають пов’язані дані від "
           "некоректного видалення.")


# ----------------------------------------------------------------------------
# Лабораторна робота 6
# ----------------------------------------------------------------------------

def lab6(doc):
    cover(
        doc, 6,
        "розробка RESTful API для доступу до даних платформи «WorkNest» та керування ними",
        "спроєктувати й реалізувати версіонований REST API з JWT-авторизацією, рольовим доступом, "
        "пагінацією, фільтрацією та коректними HTTP-статусами для всіх ресурсів системи.",
        [
            "визначити структуру ресурсів і маршрутів API;",
            "реалізувати JWT-авторизацію та захист ендпоінтів;",
            "забезпечити CRUD-операції для довідників, просторів, бронювань, оплат і відгуків;",
            "врахувати рольові обмеження та бізнес-правила бронювання;",
            "додати пагінацію, фільтри, документацію й перевірити API тестовими запитами.",
        ],
    )

    heading(doc, "1. Архітектура API")
    p(doc, "REST API розміщено за префіксом `/api/v1`. Він повертає JSON і не залежить від HTML-шаблонів. "
           "Колекції мають формат `{ data, meta }`, де `meta` містить `page`, `limit`, `total` і `pages`. "
           "Одиничний ресурс повертається як `{ data }`. Помилки мають узгоджений формат `{ error }`, "
           "а помилки валідації — `{ error, details }` з переліком полів.")
    p(doc, "Код API повторно використовує моделі, реєстр ресурсів і рушій валідації з попередніх робіт. "
           "Для довідників застосовано універсальний контролер, а для бронювань і відгуків — окремі "
           "контролери з бізнес-логікою.")

    heading(doc, "2. JWT-авторизація")
    p(doc, "Клієнт надсилає email і пароль на `POST /api/v1/auth/login`. Сервер перевіряє bcrypt-хеш "
           "і повертає JWT з терміном дії 8 годин. Захищені запити передають токен у заголовку "
           "`Authorization: Bearer <token>`. Middleware `authenticateApi` перевіряє підпис, завантажує "
           "користувача та встановлює `req.user`; `optionalApiAuth` дозволяє публічні запити, "
           "але підвищує видимість даних для авторизованого адміністратора чи менеджера.")
    code_block(doc, """// src/middleware/apiAuth.js (фрагмент)
export function signToken(user) {
  return jwt.sign(
    { sub: user.UserID, role: user.Role, email: user.Email },
    JWT_SECRET, { expiresIn: '8h' }
  );
}

export async function authenticateApi(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Потрібна авторизація' });
  }
  try {
    const payload = jwt.verify(header.slice(7).trim(), JWT_SECRET);
    req.user = await User.findByPk(payload.sub, {
      include: [{ model: Location, as: 'ManagerLocation' }]
    });
    if (!req.user) return res.status(401).json({ error: 'Користувача не знайдено' });
    return next();
  } catch {
    return res.status(401).json({ error: 'Токен недійсний або прострочений' });
  }
}""")

    heading(doc, "3. Ресурси та маршрути")
    caption_table(doc, 1, "Основні ресурси REST API")
    table(doc,
          ["Колекція", "Читання", "Запис", "Фільтри"],
          [
              ["/api/v1/locations", "Публічно", "admin", "q"],
              ["/api/v1/workspace-types", "Публічно", "admin", "q"],
              ["/api/v1/amenities", "Публічно", "admin", "q"],
              ["/api/v1/workspaces", "Публічно (доступні)", "admin; manager — своя локація", "q, location, type, minCapacity"],
              ["/api/v1/users", "admin", "admin", "q, role"],
              ["/api/v1/bookings", "admin; manager — своя локація; visitor — свої", "авторизовані", "status, workspace, user, from, to"],
              ["/api/v1/payments", "admin; manager — своя локація", "admin", "status, method"],
              ["/api/v1/reviews", "Публічно", "авторизовані (власні)", "workspace, user"],
          ],
          widths=[4.4, 5.4, 4.2, 3.0], font_size=8.8)
    p(doc, "Для кожної колекції підтримуються методи `GET`, `POST`, `PUT`, `PATCH` і `DELETE` з урахуванням "
           "прав. Пагінація задається параметрами `page` і `limit` (не більше 100 записів на сторінку). "
           "Фільтри застосовуються до вибірки на сервері, а не на клієнті.")

    heading(doc, "4. Бізнес-правила бронювання")
    p(doc, "Бронювання — найскладніший ресурс API, оскільки він залежить від ролі та стану даних:")
    for item in [
        "відвідувач не передає `UserID` — сервер бере його з токена; статус примусово встановлюється `pending`;",
        "менеджер може створювати бронювання лише для просторів своєї локації;",
        "адміністратор може вказати будь-якого користувача та статус;",
        "сума розраховується як кількість годин, помножена на ціну простору;",
        "перетин із бронюваннями в статусах `pending` і `confirmed` повертає 422;",
        "відвідувач може скасувати лише власне бронювання через `PATCH /bookings/:id/cancel`;",
        "видаляти бронювання можуть лише адміністратор і менеджер своєї локації.",
    ]:
        bullet(doc, item)
    code_block(doc, """POST /api/v1/bookings
Authorization: Bearer <token>
Content-Type: application/json

{
  "WorkspaceID": 2,
  "StartTime": "2026-12-22T10:00",
  "EndTime": "2026-12-22T12:00",
  "Comment": "Зустріч із командою"
}

HTTP/1.1 201 Created
{
  "data": {
    "BookingID": 8,
    "UserID": 4,
    "Status": "pending",
    "TotalPrice": "700.00",
    "Workspace": { "Name": "Переговорна «Дніпро»", "Location": { "City": "Київ" } }
  }
}""")

    heading(doc, "5. Коди відповідей і обробка помилок")
    caption_table(doc, 2, "HTTP-статуси API")
    table(doc,
          ["Код", "Значення", "Приклад"],
          [
              ["200", "Успішний запит", "Отримання колекції або оновлення"],
              ["201", "Ресурс створено", "POST /bookings"],
              ["204", "Ресурс видалено", "DELETE /reviews/3"],
              ["400", "Некоректний ідентифікатор", "GET /workspaces/abc"],
              ["401", "Немає або прострочений токен", "GET /bookings без заголовка"],
              ["403", "Недостатньо прав", "POST /workspaces від відвідувача"],
              ["404", "Ресурс не знайдено", "GET /workspaces/999"],
              ["409", "Конфлікт або порушення зв’язків", "Повторний відгук, видалення локації"],
              ["422", "Помилка валідації", "EndTime раніше за StartTime"],
          ],
          widths=[1.8, 6.4, 8.8], font_size=9.5)

    heading(doc, "6. Документація та тестування")
    p(doc, "Для API створено сторінку документації `/api`, де описано авторизацію, ресурси, приклади "
           "запитів і коди відповідей. Перевірка виконувалася через curl і браузер. Основні сценарії "
           "наведено в таблиці 6.3.")
    caption_table(doc, 3, "Результати тестування API")
    table(doc,
          ["Сценарій", "Очікування", "Результат"],
          [
              ["POST /auth/login (admin)", "200 і JWT", "200, токен отримано"],
              ["GET /workspaces без токена", "лише available", "200, 6 доступних просторів"],
              ["GET /bookings без токена", "401", "401, повідомлення про авторизацію"],
              ["POST /workspaces від відвідувача", "403", "403, недостатньо прав"],
              ["POST /bookings від відвідувача", "201, UserID з токена", "201, статус pending, сума 700.00"],
              ["POST /bookings із перетином", "422", "422, простір уже заброньовано"],
              ["PATCH /bookings/8/cancel", "200, статус cancelled", "200, статус змінено"],
              ["DELETE /locations/1", "409 через зв’язки", "409, прив’язано 4 простори"],
              ["GET /users від менеджера", "403", "403, недостатньо прав"],
          ],
          widths=[6.8, 4.6, 5.6], font_size=9)
    figure(doc, "Лаб6-api.jpeg", "Рис. 6.1. Сторінка документації REST API",
           max_width_cm=13.4, max_height_cm=16.2)
    p(doc, "Окремо перевірено формат відповіді у разі порушення бізнес-правила. Запит на бронювання "
           "вже зайнятого проміжку часу повертає статус 422 і пояснення, до якого поля належить помилка.")
    code_block(doc, """POST /api/v1/bookings
HTTP/1.1 422 Unprocessable Entity

{
  "error": "Помилка валідації даних",
  "details": {
    "StartTime": "Цей простір уже заброньовано на обраний проміжок часу"
  }
}""")
    figure(doc, "Лаб6-json.jpeg", "Рис. 6.2. Відповідь API для колекції робочих місць",
           max_width_cm=13.4, max_height_cm=16.2)

    heading(doc, "7. Висновки")
    p(doc, "У лабораторній роботі створено RESTful API для платформи WorkNest. Реалізовано JWT-авторизацію, "
           "рольовий доступ, CRUD-операції для всіх ресурсів, пагінацію, фільтрацію та узгоджені HTTP-статуси. "
           "Бізнес-правила бронювання враховують роль користувача, автоматичний розрахунок вартості, "
           "перевірку перетину та заборону доступу до чужих даних. API повторно використовує модель даних "
           "і валідацію попередніх лабораторних робіт, що підтверджує цілісність архітектури застосунку.")


# ----------------------------------------------------------------------------
# Генерація
# ----------------------------------------------------------------------------

REPORTS = [
    (1, "Лабораторна_робота_1_Марцінко", lab1),
    (2, "Лабораторна_робота_2_Марцінко", lab2),
    (3, "Лабораторна_робота_3_Марцінко", lab3),
    (4, "Лабораторна_робота_4_Марцінко", lab4),
    (5, "Лабораторна_робота_5_Марцінко", lab5),
    (6, "Лабораторна_робота_6_Марцінко", lab6),
]


def main():
    for number, filename, builder in REPORTS:
        doc = setup_document(f"Лабораторна робота {number} — WorkNest")
        builder(doc)
        path = os.path.join(OUT, f"{filename}.docx")
        doc.save(path)
        print("saved", path)


if __name__ == "__main__":
    main()
