"""Задаёт новый пароль тестовым аккаунтам. Пароль вводится с клавиатуры и в коде не хранится."""
from getpass import getpass

import bcrypt

from db import get_db_connection

password = getpass("Новый пароль для тестовых аккаунтов (8-72 символа): ")
if not 8 <= len(password.encode("utf-8")) <= 72:
    raise SystemExit("Пароль должен быть от 8 до 72 символов")
hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

conn = get_db_connection()
try:
    with conn.cursor() as cursor:
        cursor.execute(
            "UPDATE users SET password_hash = %s WHERE email IN ('admin@market.ru', 'eduard@example.ru')",
            (hashed,),
        )
    print("Пароли обновлены")
finally:
    conn.close()
