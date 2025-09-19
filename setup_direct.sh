#!/bin/bash

# Start backend
cd backend || exit
source env/bin/activate
python3 manage.py runserver &
BACKEND_PID=$!

# Start frontend
cd ../frontend || exit
yarn dev &
FRONTEND_PID=$!

# Wait for both to finish
wait $BACKEND_PID $FRONTEND_PID
