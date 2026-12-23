# Try Dawnwing

Thank you for trying Dawnwing before it is published. You are testing the library, not the other way
round: **wherever you get stuck, that is what we want to know.**

## Start

You need [Node](https://nodejs.org) 22.18 or later. In this folder:

```bash
npm install
npm run dev
```

Open the address it prints. You see an ordinary page with one part made with Dawnwing. That part is in
`src/TaskList.tsx`.

The guides are in `node_modules/dawnwing/docs`. Start with `guide.md` and `sources.md`.

## Build two things

1. **Let people add tasks,** with a form that does not accept an empty title. See `forms.md`.
2. **Load something from a server** and show it: while it loads, when it is there, and when it fails.
   See `resource` in `sources.md`. This address works: `https://jsonplaceholder.typicode.com/users`.

Then, if you like, put a part of your own in a page or project that you already have. See `elements.md`.

Run `npm run doctor` when you think you are done.

## Tell us

Please write things down as they happen. Short notes are fine.

1. What did you try first that did not work? What did you expect?
2. Which error message, or silence, did not help you?
3. What did you have to look up more than once?
4. Did `signal`, `each` and views such as `<list.empty>` make sense? When?
5. Did the doctor say something wrong, or miss a mistake you made?
6. What did you miss?
7. Would you use it for a small part of a real page? Why, or why not?

Send your notes, and `src` if you can, to the person who gave you this folder. Please do not share the
folder with others yet.
