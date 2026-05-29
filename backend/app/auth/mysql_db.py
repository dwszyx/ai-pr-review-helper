import pymysql
from app.config import config


def get_mysql():
    return pymysql.connect(
        host="127.0.0.1",
        user=config.MYSQL_USER,
        password=config.MYSQL_PASSWORD,
        database="ai_pr_reviewer",
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
    )
