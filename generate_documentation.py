#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Пояснювальна записка WorkNest у форматі прикладу (Letter, 14 pt, 1" поля)."""

import os
from docx import Document
from docx.shared import Pt, Cm, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "Звіти")

GITHUB_URL = "https://github.com/martsinko/worknest"
APP_URL = "https://viscous-gosling-dumpster.ngrok-free.dev"
VIDEO_URL = "https://github.com/martsinko/worknest/releases/download/v1.0/WorkNest-demo.mp4"

BLUE = RGBColor(0x05, 0x63, 0xC1)
RED = RGBColor(0xB4, 0x23, 0x18)


def set_font(run, size=14, bold=False, italic=False, color=None, underline=False, name="Times New Roman"):
    run.font.name = name
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.underline = underline
    if color:
        run.font.color.rgb = color
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)


def add_hyperlink(paragraph, url, text, size=14):
    part = paragraph.part
    r_id = part.relate_to(url, RT.HYPERLINK, is_external=True)
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), r_id)
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    rfonts = OxmlElement("w:rFonts")
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), "Times New Roman")
    rpr.append(rfonts)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0563C1")
    rpr.append(color)
    u = OxmlElement("w:u")
    u.set(qn("w:val"), "single")
    rpr.append(u)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(size * 2))
    rpr.append(sz)
    run.append(rpr)
    t = OxmlElement("w:t")
    t.text = text
    run.append(t)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


def rich(paragraph, text, size=14):
    import re
    for part in re.split(r"(\*\*.*?\*\*)", text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            set_font(run, size=size, bold=True, italic=True)
        else:
            run = paragraph.add_run(part)
            set_font(run, size=size)


def body(doc, text, indent=True, align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_before=0, space_after=0):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(1.25 if indent else 0)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.alignment = align
    rich(p, text)
    return p


def centered(doc, text, bold=False, italic=True, size=14, space_before=0, space_after=0):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    parts = text.split("**")
    for index, part in enumerate(parts):
        if not part:
            continue
        run = p.add_run(part)
        set_font(run, size=size, bold=bold or index % 2 == 1, italic=italic)
    return p


def shade(cell, fill="E9EFEC"):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tc_pr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for tag, value in (("top", top), ("bottom", bottom), ("start", left), ("end", right)):
        node = OxmlElement(f"w:{tag}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tc_pr.append(mar)


def accounts_table(doc):
    rows = [
        ("Адміністратор", "admin@worknest.ua", "admin123"),
        ("Менеджер", "manager@worknest.ua", "manager123"),
        ("Відвідувач", "visitor@worknest.ua", "visitor123"),
    ]
    widths = [4.6, 7.2, 4.7]
    table = doc.add_table(rows=1, cols=3)
    table.style = "Table Grid"
    table.autofit = False
    headers = ("Роль", "Логін", "Пароль")
    for i, text in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.width = Cm(widths[i])
        cell.text = ""
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.line_spacing = 1.0
        run = p.add_run(text)
        set_font(run, size=14, bold=True)
        shade(cell)
        cell_margins(cell)

    for role, login, password in rows:
        cells = table.add_row().cells
        for i, value in enumerate((role, login, password)):
            cell = cells[i]
            cell.width = Cm(widths[i])
            cell.text = ""
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.first_line_indent = Cm(0)
            p.paragraph_format.line_spacing = 1.0
            run = p.add_run(value)
            set_font(run, size=14, bold=(i == 0), italic=(i == 0))
            cell_margins(cell)


def build():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    for attr in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(section, attr, Inches(1))

    style = doc.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(14)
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

    centered(doc, "Платформа бронювання робочих місць у коворкінгу «WorkNest»")
    centered(doc, "Студента групи КН-2427Б")
    centered(doc, "Марцінка Назарія Івановича")
    doc.add_paragraph()

    body(doc, "Вебзастосунок призначений для бронювання робочих місць у коворкінгу: довідники локацій, "
              "типів просторів і зручностей; погодинне бронювання переговорних кімнат, приватних офісів "
              "і подієвих зал; автоматичний розрахунок вартості; оплати, відгуки та розмежування доступу "
              "за трьома ролями.")

    body(doc, "Покликання на гітхаб репозиторій застосунку:", indent=False)
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.line_spacing = 1.5
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_hyperlink(p, GITHUB_URL, GITHUB_URL)

    body(doc, "Покликання на робочий вебзастосунок:", indent=False, space_before=6)
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.line_spacing = 1.5
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_hyperlink(p, APP_URL, APP_URL)

    body(doc, "**Адміністратор** – бачить панель керування зі статистикою по всіх розділах і має повний "
              "доступ до довідників: створення, редагування та видалення записів (локації, типи просторів, "
              "зручності, робочі місця, користувачі, бронювання, оплати, відгуки). Перед видаленням система "
              "перевіряє зв’язки й не дає зламати цілісність даних. Також адміністратор створює облікові "
              "записи менеджерів і призначає їм локацію.")
    body(doc, "**Менеджер** – працює лише зі своєю локацією: бачить її простори та бронювання, створює, "
              "редагує й видаляє робочі місця, змінює статуси бронювань. Чужі локації, користувачі, "
              "довідники й оплати йому недоступні.")
    body(doc, "**Відвідувач** – переглядає каталог, бронює вільні простори, бачить власні бронювання "
              "та скасовує їх, залишає відгуки. Редагування довідників, чужих бронювань і панель "
              "керування для цієї ролі закриті.")
    body(doc, "Доступ розмежований на сервері: неавторизованого користувача перекидає на сторінку входу, "
              "а спроба відкрити розділ іншої ролі повертає сторінку «Доступ заборонено (403)».")

    centered(doc, "**Тестові облікові записи:**", bold=True, italic=True, space_before=10, space_after=6)
    accounts_table(doc)

    body(doc, "Покликання для перегляду відеопрезентації проєкту:", indent=False, space_before=12)
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.line_spacing = 1.5
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_hyperlink(p, VIDEO_URL, VIDEO_URL)

    body(doc, "Відео починається з головної сторінки платформи WorkNest. На ній видно статистику, "
              "найближчі вільні простори, картки локацій і короткий опис того, як працює бронювання. "
              "Далі відкриваємо каталог робочих місць. Каталог підтримує пошук за назвою, фільтри за "
              "локацією, типом простору та місткістю; усі фільтри обробляються на сервері. Відкриваємо "
              "переговорну «Дніпро»: на сторінці є опис, зручності, вартість за годину, локація та відгуки "
              "із середньою оцінкою.")
    body(doc, "Далі входимо як відвідувач. Після входу відкривається особистий кабінет із переліком "
              "власних бронювань, статусами та сумами. Відвідувач бачить лише свої записи. Пробуємо "
              "відкрити адміністративну панель — сервер повертає сторінку «Доступ заборонено», код 403. "
              "Це показує, що роль перевіряється на сервері, а не приховуванням посилань.")
    body(doc, "Потім входимо як менеджер локації «Поділ». Панель керування показує лише цю локацію: "
              "кількість просторів, бронювань і оплат. У списку робочих місць є тільки простори WorkNest "
              "Поділ. Відкриваємо форму редагування бронювання: менеджер може змінити статус, час або "
              "коментар, але не бачить бронювань іншої локації. Спроба відкрити чужий запис за прямим "
              "посиланням також завершується сторінкою 403.")
    body(doc, "В адміністративній частині відкриваємо панель зі статистикою та довідники. Адміністратор "
              "має доступ до локацій, типів просторів, зручностей, робочих місць, користувачів, бронювань, "
              "оплат і відгуків. На формі робочого місця натискаємо «Створити» з порожньою назвою: форма "
              "не зберігається, поле підсвічується, а сервер повертає повідомлення про обов’язковість. "
              "Це демонструє серверну валідацію — у формі немає атрибута required. Також показуємо "
              "перевірку зв’язків: локацію, до якої прив’язані робочі місця, видалити не можна.")
    body(doc, "Наприкінці відкриваємо REST API. Сторінка API містить опис ресурсів, авторизації через "
              "Bearer JWT, приклади запитів і коди відповідей. Виконуємо публічний запит до колекції "
              "робочих місць і бачимо JSON із даними та метаінформацією пагінації. Для захищених запитів "
              "потрібен токен, отриманий на сторінці входу API; роль і права перевіряються на сервері. "
              "Мета відео — показати повний цикл роботи з даними для трьох ролей і пояснити, що обмеження "
              "доступу реалізовані на сервері.")

    path = os.path.join(OUT, "Пояснююча_Марцінко_КН2427Б.docx")
    doc.save(path)
    print("saved", path)


if __name__ == "__main__":
    build()
