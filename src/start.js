import { setupStudentLogin } from './features/student-login.js';

// Let sign-in and session restoration start while Three.js loads.
setupStudentLogin(import('./main.js'));
