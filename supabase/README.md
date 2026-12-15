# Turning on classrooms (one-time setup, about 10 minutes)

Student accounts, progress tracking and the teacher dashboard use a free Supabase project.
Until it is set up, the game still works: progress just stays on each device.

## 1. Create the project
1. Go to <https://supabase.com>, sign up, and click **New project**.
2. Pick a name (e.g. `time-explorers`), a strong database password (keep it to yourself), and the region closest to your school.

## 2. Create the tables and security rules
1. In the project, open **SQL Editor → New query**.
2. Paste everything from [`schema.sql`](schema.sql) and click **Run**. It should say *Success*.
   (You can run it again later after updates; it keeps existing data.)

## 3. Let teachers sign in
**Authentication → URL Configuration**:
- **Site URL:** `https://ashephard15.github.io/metaclubhouse/`
- **Redirect URLs:** add `https://ashephard15.github.io/metaclubhouse/**`

(Optional) **Authentication → Emails**: edit the confirmation email text, or turn off
"Confirm email" if you'd rather teachers can sign in straight away.

## 4. Connect the game
**Project Settings → API** shows two values. Both are safe to publish (the security rules in
`schema.sql` decide what anyone can see):
- **Project URL** (looks like `https://abcd1234.supabase.co`)
- **anon public** key (a long text starting with `eyJ`)

Put them in `src/online/config.ts` (or send them to Claude to do it), then deploy.
**Never** share the `service_role` key or your database password: they aren't needed.

## How it works
- **Teachers** create an account with their email at `…/metaclubhouse/#teacher` (or the 👥 button on the
  title screen), create a class, and type their students' first names. Each student gets 3 secret
  pictures; print the login cards right away (the pictures are stored scrambled and can't be shown again,
  but you can give a student new ones at any time).
- **Students** tap PLAY, type the class code, tap their name, and tap their 3 pictures. No email or
  password. Their game is saved online, so they can carry on from any device.
- 5 wrong picture tries lock that name for 2 minutes.
- Each teacher can only ever see their own classes. Students can't see anyone else's data.

## What the dashboard tracks
- Answers to every question (right or wrong, which try, subject: Math, Science, History or Detective)
- Hints asked for, treasures found, places completed, the mystery
- Minutes played (counted while the game is open and being played)
- "Needs help" alerts: the same question missed 3+ times, under 60% right in a subject,
  4+ hints in one place, or 15+ minutes in a place without finding anything new

## Privacy
Only a first name or nickname is stored for each student, plus their game progress. No email,
birthday, photo or location. Removing a student (or a class) deletes all of their data.
Check your school or district's rules for student data before using it with a class.
