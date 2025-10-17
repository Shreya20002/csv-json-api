const express = require('express');
const router = express.Router();
const parseCSVtoJSON = require('../utils/csvParser');
const { calculateAgeDistribution } = require('../utils/helpers');
const pool = require('../db/pool');
const config = require('../config/env');
const { Pool } = require('pg');

router.post('/upload', async (req, res) => {
  try {
    if (!config.csvPath) {
      return res.status(400).json({ error: 'CSV_FILE_PATH is not configured' });
    }

    // Basic validation: file exists and readable
    const fs = require('fs');
    if (!fs.existsSync(config.csvPath)) {
      return res.status(400).json({ error: 'CSV file not found at CSV_FILE_PATH' });
    }

    const records = parseCSVtoJSON(config.csvPath);

    const users = records.map(record => {
      const { name, age, ...rest } = record;
      const fullName = `${name.firstName} ${name.lastName}`;
      const { address = {}, ...additional } = rest;
      return {
        name: fullName,
        age: parseInt(age, 10),
        address,
        additional_info: Object.keys(additional).length ? additional : null
      };
    });

    // Ensure target database exists; create it if missing
    let client;
    try {
      client = await pool.connect();
    } catch (connErr) {
      if (connErr && connErr.code === '3D000') { // invalid_catalog_name -> DB missing
        const adminPool = new Pool({ ...config.db, database: 'postgres' });
        const admin = await adminPool.connect();
        try {
          const dbName = config.db.database;
          const existsRes = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
          if (existsRes.rowCount === 0) {
            await admin.query(`CREATE DATABASE "${dbName}"`);
          }
        } finally {
          admin.release();
          await adminPool.end();
        }
        // retry original connection
        client = await pool.connect();
      } else {
        throw connErr;
      }
    }
    try {
      await client.query('BEGIN');
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.users (
          name varchar NOT NULL,
          age int4 NOT NULL,
          address jsonb NULL,
          additional_info jsonb NULL,
          id serial4 NOT NULL,
          CONSTRAINT users_pkey PRIMARY KEY (id)
        );
      `);

      const insertQuery = `
        INSERT INTO public.users (name, age, address, additional_info)
        VALUES ($1, $2, $3, $4)
      `;

      // Batch inserts in chunks to handle large files (e.g., > 50k rows)
      const chunkSize = 1000;
      for (let i = 0; i < users.length; i += chunkSize) {
        const chunk = users.slice(i, i + chunkSize);
        for (const user of chunk) {
          await client.query(insertQuery, [
            user.name,
            user.age,
            JSON.stringify(user.address),
            JSON.stringify(user.additional_info)
          ]);
        }
      }

      await client.query('COMMIT');
    } catch (dbErr) {
      await client.query('ROLLBACK');
      throw dbErr;
    } finally {
      client.release();
    }

    const distribution = calculateAgeDistribution(users);
    console.log('Age-Group % Distribution');
    console.table({
      '< 20': distribution['<20'],
      '20 to 40': distribution['20-40'],
      '40 to 60': distribution['40-60'],
      '> 60': distribution['60+']
    });

    res.json({ message: 'Data uploaded successfully', distribution });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
