-- ========================================================
-- База данных для интернет-магазина продуктов (ПМ.01)
-- Соответствует требованиям ТЗ и 152-ФЗ РФ
-- ========================================================

CREATE DATABASE IF NOT EXISTS `food_store` 
  DEFAULT CHARACTER SET utf8mb4 
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `food_store`;

-- Таблица пользователей (покупатели и администраторы)
CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `full_name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(191) NOT NULL UNIQUE,
    `phone` VARCHAR(30) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
    `address` VARCHAR(255) DEFAULT NULL,
    `consent_152_fz` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Согласие на обработку персональных данных',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_users_email` (`email`),
    INDEX `idx_users_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Таблица категорий товаров
CREATE TABLE IF NOT EXISTS `categories` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL UNIQUE,
    `icon` VARCHAR(30) DEFAULT '📦'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Таблица товаров
CREATE TABLE IF NOT EXISTS `products` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `category_id` INT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `price` DECIMAL(10,2) NOT NULL,
    `old_price` DECIMAL(10,2) DEFAULT NULL,
    `stock` INT NOT NULL DEFAULT 0,
    `unit` VARCHAR(20) NOT NULL DEFAULT 'шт',
    `emoji` VARCHAR(20) DEFAULT '🍏',
    `description` TEXT,
    `rating` DECIMAL(2,1) DEFAULT 5.0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Таблица заказов
CREATE TABLE IF NOT EXISTS `orders` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `order_number` VARCHAR(50) NOT NULL UNIQUE,
    `delivery_address` VARCHAR(255) NOT NULL,
    `delivery_type` ENUM('courier', 'pickup') NOT NULL DEFAULT 'courier',
    `payment_method` ENUM('card_online', 'cash_courier') NOT NULL DEFAULT 'card_online',
    `total_amount` DECIMAL(10,2) NOT NULL,
    `status` ENUM('paid', 'packing', 'delivering', 'delivered', 'cancelled') NOT NULL DEFAULT 'paid',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Таблица отзывов
CREATE TABLE IF NOT EXISTS `reviews` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `product_id` INT NOT NULL,
    `rating` INT NOT NULL CHECK (`rating` BETWEEN 1 AND 5),
    `comment` TEXT NOT NULL,
    `is_approved` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Проверка модератором по ТЗ п.3.9',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Тестовые учетные записи:
-- Пароль для обоих аккаунтов: password123
-- Хеш сгенерирован алгоритмом bcrypt
INSERT INTO `users` (`id`, `full_name`, `email`, `phone`, `password_hash`, `role`, `address`, `consent_152_fz`) VALUES
(1, 'Эдуард Туктаров', 'eduard@example.ru', '+79991234567', '$2b$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'customer', 'г. Москва, ул. Ленина, д. 24, кв. 58', 1),
(2, 'Администратор Сервиса', 'admin@market.ru', '+79990000000', '$2b$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin', 'Центральный офис', 1)
ON DUPLICATE KEY UPDATE `email`=`email`;

-- Демо-заказы для Эдуарда (отображаются в истории заказов личного кабинета)
INSERT INTO `orders` (`user_id`, `order_number`, `delivery_address`, `delivery_type`, `payment_method`, `total_amount`, `status`, `created_at`) VALUES
(1, '2026-104', 'г. Москва, ул. Ленина, д. 24, кв. 58', 'courier', 'card_online', 698.00, 'delivering', '2026-09-14 12:30:00'),
(1, '2026-089', 'г. Москва, ул. Ленина, д. 24, кв. 58', 'courier', 'card_online', 270.00, 'delivered',  '2026-09-02 18:05:00')
ON DUPLICATE KEY UPDATE `order_number`=`order_number`;

-- Позиции заказов
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Категории (без них не сохраняются отзывы)
INSERT IGNORE INTO `categories` (`id`, `name`, `slug`, `icon`) VALUES
(1, 'Молочные продукты', 'dairy', '🥛'),
(2, 'Хлеб и выпечка', 'bread', '🥖'),
(3, 'Овощи и зелень', 'vegetables', '🥕'),
(4, 'Фрукты и ягоды', 'fruits', '🍎'),
(5, 'Мясо и птица', 'meat', '🥩'),
(6, 'Рыба и морепродукты', 'seafood', '🐟'),
(7, 'Бакалея', 'grocery', '🌾'),
(8, 'Кондитерские изделия', 'sweets', '🍫'),
(9, 'Напитки', 'drinks', '🧃'),
(10, 'Замороженные продукты', 'frozen', '❄️'),
(11, 'Продукты к рождественскому столу', 'christmas', '🎄');

INSERT IGNORE INTO `categories` (`id`, `name`, `slug`, `icon`) VALUES (12, 'Корма для животных', 'pets', '🐾');
