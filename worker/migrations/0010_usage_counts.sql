CREATE TABLE IF NOT EXISTS usage_counts (
 day TEXT NOT NULL,
 metric TEXT NOT NULL,
 total INTEGER NOT NULL,
 PRIMARY KEY (day, metric)
);
