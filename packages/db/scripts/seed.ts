import { seedDemo } from '../seed/demo';
import { roleUrl } from './env';

if (process.env.NODE_ENV === 'production') throw new Error('The demo seed is for development and CI only.');
await seedDemo(process.env.DATABASE_OWNER_URL ?? roleUrl('owner'));
console.log('Seeded the demo organisation.');
