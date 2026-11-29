import { app, initializeServices } from "./app.js";
import { startSubscriptionReminderScheduler } from "./src/modules/subscriptions/subscription-reminders.js";

await initializeServices();
startSubscriptionReminderScheduler();
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Server running on port ${port}`));
