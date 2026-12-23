# BookWell

Online appointment booking for clinics, salons and studios, built on the **MEAN stack**:
**MongoDB**, **Express 5**, **Angular 20** and **Node.js**.
Customers pick a service, a staff member and a free time slot; staff approve and complete bookings;
admins manage services and see how the business is doing.

[![CI](https://github.com/skpanchal393/bookwell/actions/workflows/ci.yml/badge.svg)](https://github.com/skpanchal393/bookwell/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-8-47A248?logo=mongodb&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-20-DD0031?logo=angular&logoColor=white)

## Features

- **Live availability**: free slots are worked out from each staff member's weekly working hours, the service length
  and existing bookings, in the business time zone (IST by default)
- **No double booking**: the API re-checks the slot when a booking is made, and a partial unique index on
  `(staff, start)` for active bookings blocks two requests that race each other
- **Booking workflow**: pending → confirmed → completed, or cancelled. Who can do what is defined in one
  transition table per role; customers can cancel up to 2 hours before (configurable)
- **Three roles**: customer (self sign-up), staff (own schedule and working hours), admin (services, staff, all bookings, stats)
- **Admin dashboard**: upcoming bookings, approvals waiting, completed visits, revenue this month and most booked services
  (MongoDB aggregation with `$lookup`)
- JWT auth with bcrypt, request validation with **zod**, Helmet security headers, CORS config, central error handler
- Angular app with a 3-step booking flow, role-based navigation, route guards with return URL and an auth interceptor
- Tests: slot maths (unit) and API tests with Supertest against a real MongoDB in GitHub Actions

## Tech stack

| Layer    | Tools |
|----------|-------|
| Backend  | Node.js 22, Express 5 (ES modules), Mongoose 9, zod, jsonwebtoken, bcryptjs, Helmet |
| Database | MongoDB 8 |
| Frontend | Angular 20 standalone components, signals, `effect`, reactive forms, functional guards and interceptor |
| Testing  | Node.js test runner, Supertest, Karma/Jasmine |
| DevOps   | Docker Compose, GitHub Actions, ESLint |

## Getting started

### With Docker

```bash
docker compose up --build
docker compose exec api node src/seed.js   # demo data
```

App: http://localhost:4200 · API: http://localhost:4000/api

### Without Docker

Needs Node.js 20+ and MongoDB.

```bash
cd api
cp .env.example .env
npm install
npm run seed
npm run dev          # http://localhost:4000

cd ../web
npm install
npm start            # http://localhost:4200
```

Demo accounts after seeding (password `Password@123`):

| Email | Role |
|-------|------|
| customer@bookwell.dev | Customer |
| meera@bookwell.dev, rohan@bookwell.dev, kavya@bookwell.dev | Staff |
| admin@bookwell.dev | Admin |

## API overview

| Method | Route | Access |
|--------|-------|--------|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/auth/me` | signed in |
| GET | `/api/services`, `/api/services/:id` | public |
| POST / PATCH | `/api/services` | admin |
| GET | `/api/staff?service=` | public |
| GET | `/api/staff/:id/availability?service=&date=YYYY-MM-DD` | public |
| POST | `/api/staff` | admin |
| PATCH | `/api/staff/:id` (services, working hours) | admin, or the staff member |
| GET | `/api/bookings?upcoming=true&status=` | own bookings (customer, staff), all (admin) |
| POST | `/api/bookings` | customer |
| PATCH | `/api/bookings/:id/status` | depends on role and current status |
| GET | `/api/bookings/stats/summary` | admin |

Example:

```http
GET /api/staff/66f.../availability?service=66e...&date=2027-01-11
→ { "slots": [ { "start": "2027-01-11T04:30:00.000Z", "end": "2027-01-11T05:00:00.000Z" }, ... ] }

POST /api/bookings
{ "service": "66e...", "staff": "66f...", "start": "2027-01-11T10:00:00+05:30", "notes": "First visit" }
```

## Project structure

```
bookwell/
├── api/
│   ├── src/
│   │   ├── lib/slots.js        pure scheduling functions (free slots, overlap, time zone)
│   │   ├── models/             User (with working hours), Service, Booking
│   │   ├── routes/             auth, services, staff + availability, bookings + stats
│   │   ├── middleware/         JWT auth, role check, zod validation, error handler
│   │   └── seed.js             demo clinic
│   └── test/                   unit and API tests
├── web/src/app/
│   ├── core/                   auth service, interceptor, guard, API service, models
│   └── pages/                  home, login/register, booking flow, bookings/schedule, admin
└── docker-compose.yml
```

## Tests

```bash
cd api
npm test                                              # unit tests
MONGODB_TEST_URI=mongodb://localhost:27017/bookwell_test npm test   # plus API tests

cd ../web
npx ng test --watch=false
```

## License

MIT
