A frontend experiment in approving 10,000 items without making the browser cry. This is not a CRUD app — it’s a **performance and UX engineering exercise**.

&emsp;• Processes massive async workloads with a concurrency-limited queue (4-6 requests at a time rather than all 10,000 at once)

&emsp;• UI stays responsive while requests run in the background, freely navigate to different paginated items

&emsp;• Batches state updates to avoid too many rerenders

&emsp;• Prioritizes what the user is looking at (because <UX)

&emsp;• Shows real time progress

&emsp;• Good UX - A retry mechanism could be designed to handle failed requests, along with a summary of the items processed

---

Built to answer:

> *How do you process thousands of actions in the frontend without freezing the app?*

---
<img width="500" alt="image" src="https://github.com/user-attachments/assets/91a07fac-63fe-4c5c-bb06-07042025099a" />


<img width="500" alt="image" src="https://github.com/user-attachments/assets/239f4bf5-46ab-493c-9849-5cf6971d93f9" />

---

[json-server](https://www.npmjs.com/package/json-server) is used here to make GET/PATCH requests, for making 'actual' API calls.

To run locally:

1. Install packages
```bash
npm i
```

2. Run the dummy server for making API calls
```bash
node server.cjs
```

3. In another terminal, run the React app
```bash
npm run dev
```

