SET TIME ZONE 'Europe/Kyiv';

-- ============================================================
-- WorkNest — платформа бронювання робочих місць у коворкінгу
-- Лабораторна робота 1. Схема бази даних PostgreSQL
-- ============================================================

DROP TABLE IF EXISTS "session" CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS workspace_amenities CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS workspaces CASCADE;
DROP TABLE IF EXISTS amenities CASCADE;
DROP TABLE IF EXISTS workspace_types CASCADE;
DROP TABLE IF EXISTS locations CASCADE;

-- Довідник локацій (філій) коворкінгу
CREATE TABLE locations (
    "LocationID"   SERIAL PRIMARY KEY,
    "Name"         VARCHAR(150) NOT NULL,
    "City"         VARCHAR(100) NOT NULL,
    "Address"      VARCHAR(255) NOT NULL,
    "Phone"        VARCHAR(20),
    "Description"  TEXT,
    "IsActive"     BOOLEAN NOT NULL DEFAULT TRUE,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Довідник типів робочих місць
CREATE TABLE workspace_types (
    "TypeID"       SERIAL PRIMARY KEY,
    "TypeName"     VARCHAR(100) NOT NULL UNIQUE,
    "Description"  VARCHAR(255)
);

-- Довідник зручностей
CREATE TABLE amenities (
    "AmenityID"    SERIAL PRIMARY KEY,
    "AmenityName"  VARCHAR(100) NOT NULL UNIQUE,
    "Description"  VARCHAR(255)
);

-- Робочі місця / простори, які можна бронювати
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

-- Користувачі системи та їхні ролі
CREATE TABLE users (
    "UserID"       SERIAL PRIMARY KEY,
    "LocationID"   INT REFERENCES locations("LocationID") ON DELETE SET NULL,
    "FullName"     VARCHAR(255) NOT NULL,
    "Email"        VARCHAR(150) NOT NULL UNIQUE,
    "PasswordHash" VARCHAR(255) NOT NULL,
    "Role"         VARCHAR(20) NOT NULL DEFAULT 'visitor'
                   CHECK ("Role" IN ('admin', 'manager', 'visitor')),
    "Phone"        VARCHAR(20),
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Зв'язок багато-до-багатьох: робоче місце — зручність
CREATE TABLE workspace_amenities (
    "WorkspaceID"  INT NOT NULL REFERENCES workspaces("WorkspaceID") ON DELETE CASCADE,
    "AmenityID"    INT NOT NULL REFERENCES amenities("AmenityID") ON DELETE CASCADE,
    PRIMARY KEY ("WorkspaceID", "AmenityID")
);

-- Сесії (для розгортання на Vercel із PostgreSQL)
CREATE TABLE "session" (
    "sid"    VARCHAR NOT NULL COLLATE "default",
    "sess"   JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX "IDX_session_expire" ON "session" ("expire");

-- Бронювання робочих місць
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
);

-- Оплата бронювання (один-до-одного)
CREATE TABLE payments (
    "PaymentID"    SERIAL PRIMARY KEY,
    "BookingID"    INT NOT NULL UNIQUE REFERENCES bookings("BookingID") ON DELETE CASCADE,
    "Amount"       NUMERIC(10,2) NOT NULL CHECK ("Amount" > 0),
    "Method"       VARCHAR(20) NOT NULL CHECK ("Method" IN ('card', 'cash', 'invoice')),
    "Status"       VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK ("Status" IN ('pending', 'paid', 'refunded')),
    "PaidAt"       TIMESTAMPTZ,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Відгуки відвідувачів про робочі місця
CREATE TABLE reviews (
    "ReviewID"     SERIAL PRIMARY KEY,
    "UserID"       INT NOT NULL REFERENCES users("UserID") ON DELETE CASCADE,
    "WorkspaceID"  INT NOT NULL REFERENCES workspaces("WorkspaceID") ON DELETE CASCADE,
    "Rating"       INT NOT NULL CHECK ("Rating" BETWEEN 1 AND 5),
    "Comment"      TEXT,
    "CreatedAt"    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE ("UserID", "WorkspaceID")
);

CREATE INDEX idx_workspaces_location ON workspaces("LocationID");
CREATE INDEX idx_workspaces_type ON workspaces("TypeID");
CREATE INDEX idx_bookings_user ON bookings("UserID");
CREATE INDEX idx_bookings_workspace ON bookings("WorkspaceID");
CREATE INDEX idx_bookings_start ON bookings("StartTime");
CREATE INDEX idx_users_role ON users("Role");

-- ============================================================
-- Початкові дані
-- ============================================================

INSERT INTO locations ("Name", "City", "Address", "Phone", "Description") VALUES
('WorkNest Поділ', 'Київ', 'вул. Нижній Вал, 15', '+380442001501',
 'Двоповерховий простір у центрі Подолу з терасою та подієвою залою.'),
('WorkNest Центр', 'Львів', 'просп. Свободи, 28', '+380322001502',
 'Коворкінг поруч із площею Ринок, орієнтований на IT-команди та фрілансерів.');

INSERT INTO workspace_types ("TypeName", "Description") VALUES
('Open space', 'Відкритий простір із гнучким розташуванням робочих місць'),
('Переговорна кімната', 'Закрита кімната для зустрічей і дзвінків'),
('Приватний офіс', 'Окремий офіс для команди на кілька осіб'),
('Подієва зала', 'Приміщення для лекцій, тренінгів і презентацій');

INSERT INTO amenities ("AmenityName", "Description") VALUES
('Wi-Fi', 'Високошвидкісний інтернет'),
('Проєктор', 'Проєктор із HDMI-підключенням'),
('Принтер', 'Принтер, сканер і копір'),
('Кава-поінт', 'Безлімітна кава та чай'),
('Кондиціонер', 'Клімат-контроль у приміщенні'),
('Паркінг', 'Паркувальне місце для автомобіля');

INSERT INTO workspaces
  ("LocationID", "TypeID", "Name", "Capacity", "PricePerHour", "Status", "Description") VALUES
(1, 1, 'Open Space «Поділ»', 12, 120.00, 'available',
 'Гнучкі робочі місця біля вікна, розетки та ергономічні крісла.'),
(1, 2, 'Переговорна «Дніпро»', 8, 350.00, 'available',
 'Кімната з великим екраном, фліпчартом і звукоізоляцією.'),
(1, 3, 'Офіс «Софіївський»', 4, 600.00, 'available',
 'Закритий офіс для команди з окремим входом і шафою.'),
(1, 4, 'Подієва зала «Арсенал»', 40, 900.00, 'available',
 'Зала для воркшопів із проєктором, звуком і модульними меблями.'),
(2, 1, 'Open Space «Леополіс»', 16, 110.00, 'available',
 'Світлий open space з видом на проспект Свободи.'),
(2, 2, 'Переговорна «Ратуша»', 6, 320.00, 'available',
 'Компактна кімната для переговорів і онлайн-дзвінків.'),
(2, 3, 'Офіс «Галич»', 3, 550.00, 'hidden',
 'Тихий офіс для невеликої команди, тимчасово знятий з публікації.'),
(2, 4, 'Лекторій «Політехніка»', 30, 800.00, 'maintenance',
 'Лекторій на 30 місць, триває оновлення аудіосистеми.');

INSERT INTO workspace_amenities ("WorkspaceID", "AmenityID") VALUES
(1, 1), (1, 4), (1, 5),
(2, 1), (2, 2), (2, 3), (2, 5),
(3, 1), (3, 3), (3, 4), (3, 5),
(4, 1), (4, 2), (4, 4), (4, 5), (4, 6),
(5, 1), (5, 4), (5, 5),
(6, 1), (6, 2), (6, 5),
(7, 1), (7, 3), (7, 5),
(8, 1), (8, 2), (8, 5), (8, 6);

-- Паролі: admin123, manager123, visitor123 (bcrypt, 10 раундів)
INSERT INTO users ("LocationID", "FullName", "Email", "PasswordHash", "Role", "Phone") VALUES
(NULL, 'Адміністратор WorkNest', 'admin@worknest.ua',
 '$2b$10$Ttv0uVrhyws/xioRqOOkGem31QhQajvfa.xhj0fNX0GCrngT2FXma', 'admin', '+380671110001'),
(1, 'Ковальчук Олена Ігорівна', 'manager@worknest.ua',
 '$2b$10$/shiElbjj6eYxiSmeuJcVeg.a4GkfvkoW3oa2kIu60ce8k8MVNht.', 'manager', '+380671110002'),
(2, 'Гриценко Ігор Васильович', 'manager2@worknest.ua',
 '$2b$10$/shiElbjj6eYxiSmeuJcVeg.a4GkfvkoW3oa2kIu60ce8k8MVNht.', 'manager', '+380671110003'),
(NULL, 'Марцінко Назарій Іванович', 'visitor@worknest.ua',
 '$2b$10$C8YK03XbTe75q9jDzObwI.SHh7U.qgAP5wE9gmKc8cHN8ky5cgb7m', 'visitor', '+380671110004'),
(NULL, 'Бондар Соломія Олегівна', 'solomiia@example.com',
 '$2b$10$C8YK03XbTe75q9jDzObwI.SHh7U.qgAP5wE9gmKc8cHN8ky5cgb7m', 'visitor', '+380671110005');

INSERT INTO bookings
  ("UserID", "WorkspaceID", "StartTime", "EndTime", "Status", "TotalPrice", "Comment") VALUES
(4, 2, '2026-12-05 10:00', '2026-12-05 12:00', 'confirmed', 700.00, 'Зустріч із замовником'),
(4, 1, '2026-12-06 09:00', '2026-12-06 13:00', 'pending', 480.00, 'Робота над проєктом'),
(5, 6, '2026-12-05 14:00', '2026-12-05 16:00', 'confirmed', 640.00, 'Онлайн-дзвінки з командою'),
(4, 4, '2026-12-12 10:00', '2026-12-12 18:00', 'confirmed', 7200.00, 'Воркшоп для студентів'),
(5, 5, '2026-12-08 09:00', '2026-12-08 12:00', 'cancelled', 330.00, 'Плани змінилися'),
(4, 2, '2026-11-20 10:00', '2026-11-20 11:00', 'completed', 350.00, 'Дзвінок із партнерами'),
(5, 1, '2026-11-25 12:00', '2026-11-25 15:00', 'completed', 360.00, 'Підготовка презентації');

INSERT INTO payments ("BookingID", "Amount", "Method", "Status", "PaidAt") VALUES
(1, 700.00, 'card', 'paid', '2026-12-01 09:15'),
(3, 640.00, 'card', 'paid', '2026-12-01 10:40'),
(4, 7200.00, 'invoice', 'pending', NULL),
(6, 350.00, 'card', 'paid', '2026-11-20 11:05'),
(7, 360.00, 'cash', 'paid', '2026-11-25 15:10');

INSERT INTO reviews ("UserID", "WorkspaceID", "Rating", "Comment") VALUES
(4, 2, 5, 'Тиха кімната, зручний екран і стабільний Wi-Fi. Рекомендую для дзвінків.'),
(5, 6, 4, 'Затишно, але кондиціонер трохи гучний. Загалом усе сподобалося.'),
(4, 1, 5, 'Багато розеток і смачна кава. Ідеально для роботи на цілий день.');
