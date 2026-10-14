import bcrypt
from db import get_db_connection

password = "password123"
salt = bcrypt.gensalt()
hashed = bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

print(f"Сгенерирован новый bcrypt-хеш: {hashed}")

try:
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("""
            UPDATE users 
            SET password_hash = %s 
            WHERE email IN ('admin@market.ru', 'eduard@example.ru')
        """, (hashed,))
    print("✓ Пароли для admin@market.ru и eduard@example.ru успешно обновлены на 'password123'!")
except Exception as e:
    print(f"Ошибка обновления БД: {e}")
