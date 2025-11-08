CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    total_seats INT NOT NULL CHECK (total_seats > 0),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);


CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_booking 
ON bookings(event_id, user_id);

CREATE INDEX IF NOT EXISTS idx_bookings_event_id 
ON bookings(event_id);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id 
ON bookings(user_id);


INSERT INTO events (name, total_seats) VALUES
    ('Концерт рок-группы "Звезда"', 100),
    ('Конференция по JavaScript', 50),
    ('Театральная постановка "Гамлет"', 200),
    ('Стендап-шоу', 75),
    ('Мастер-класс по кулинарии', 20);

INSERT INTO bookings (event_id, user_id) VALUES
    (1, 'user001'),
    (1, 'user002'),
    (2, 'user001'),
    (3, 'user003');

SELECT 
    e.id,
    e.name,
    e.total_seats,
    COUNT(b.id) as booked_seats,
    e.total_seats - COUNT(b.id) as available_seats
FROM events e
LEFT JOIN bookings b ON e.id = b.event_id
GROUP BY e.id, e.name, e.total_seats
ORDER BY e.id;

SELECT 
    b.id,
    e.name as event_name,
    b.user_id,
    b.created_at
FROM bookings b
JOIN events e ON b.event_id = e.id
ORDER BY b.created_at DESC;

SELECT 
    e.name as event_name,
    b.created_at
FROM bookings b
JOIN events e ON b.event_id = e.id
WHERE b.user_id = 'user001';
