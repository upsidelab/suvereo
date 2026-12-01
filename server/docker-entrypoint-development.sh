#!/bin/sh

if [ "$RUN_WORKER" = "True" ]; then
    exec watchfiles --filter python --sigint-timeout 300 --sigkill-timeout 10 "celery -A pecl.celery worker --loglevel=info -E" /app /plugins
elif [ "$RUN_BEAT" = "True" ]; then
    exec watchfiles --filter python "celery -A pecl.celery beat --loglevel=info --schedule /tmp/celerybeat-schedule" /app /plugins
else
    if [ "$RUN_MIGRATIONS" = "True" ]; then
        python manage.py migrate

        python manage.py ensuresuperuser --email=$ECL_ADMIN_EMAIL --password=$ECL_ADMIN_PASSWORD
        python manage.py seedroles
    fi

    exec python manage.py runserver 0.0.0.0:$PORT
fi
