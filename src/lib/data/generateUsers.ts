import { faker } from '@faker-js/faker';
import seedrandom from 'seedrandom';
import type { User, GenerateUsersParams } from '../metrics/types';

/**
 * Generate deterministic user data using faker with seeded RNG.
 * Each page generates the same users given the same seed and page number.
 *
 * @param params - Configuration for user generation
 * @returns Array of users with optional bloat data
 */
export function generateUsers(params: GenerateUsersParams): User[] {
  const { page, limit, bloat, seedBase } = params;

  // Create deterministic seed for this page
  const seed = `${seedBase}:${page}`;

  // Seed both faker and a local RNG
  faker.seed(hashSeed(seed));
  const rng = seedrandom(seed);

  const users: User[] = [];

  for (let i = 0; i < limit; i++) {
    const userId = `${page}-${i}`;

    const user: User = {
      id: userId,
      name: faker.person.fullName(),
      email: faker.internet.email(),
      dateOfBirth: faker.date.birthdate({ min: 18, max: 80, mode: 'age' }).toISOString(),
    };

    // Add bloat if requested
    if (bloat) {
      user.profile = {
        bio: faker.lorem.paragraphs(5),
        avatar: faker.image.avatar(),
        preferences: {
          language: faker.location.countryCode(),
          timezone: faker.location.timeZone(),
          currency: faker.finance.currencyCode(),
          dateFormat: 'YYYY-MM-DD',
          theme: faker.helpers.arrayElement(['light', 'dark', 'auto']),
          notifications: {
            email: rng() > 0.5,
            sms: rng() > 0.5,
            push: rng() > 0.5,
          },
          privacy: {
            profileVisible: rng() > 0.3,
            showEmail: rng() > 0.7,
            showBirthday: rng() > 0.5,
          },
        },
        metadata: {
          created: faker.date.past({ years: 3 }).toISOString(),
          lastLogin: faker.date.recent({ days: 30 }).toISOString(),
          loginCount: Math.floor(rng() * 500),
          accountType: faker.helpers.arrayElement(['free', 'premium', 'enterprise']),
          verified: rng() > 0.2,
          badges: Array.from({ length: Math.floor(rng() * 10) }, () =>
            faker.word.adjective()
          ),
          stats: {
            postsCount: Math.floor(rng() * 1000),
            followersCount: Math.floor(rng() * 10000),
            followingCount: Math.floor(rng() * 5000),
          },
        },
      };

      user.settings = {
        theme: faker.helpers.arrayElement(['light', 'dark', 'system']),
        notifications: {
          emailNewsletter: rng() > 0.5,
          emailProductUpdates: rng() > 0.5,
          emailSecurityAlerts: rng() > 0.1,
          pushMessages: rng() > 0.5,
          pushComments: rng() > 0.5,
          pushMentions: rng() > 0.3,
          smsSecurityAlerts: rng() > 0.7,
          smsLoginAlerts: rng() > 0.6,
        },
        privacy: {
          searchEngineIndexing: rng() > 0.4,
          showOnlineStatus: rng() > 0.5,
          allowTagging: rng() > 0.6,
          allowMessagesFrom: faker.helpers.arrayElement(['everyone', 'contacts', 'nobody']),
          dataSharing: {
            analytics: rng() > 0.5,
            marketing: rng() > 0.7,
            thirdParty: rng() > 0.8,
          },
        },
      };

      // Generate 100+ permission strings
      user.permissions = Array.from({ length: 100 + Math.floor(rng() * 50) }, (_, idx) => {
        const resource = faker.helpers.arrayElement([
          'users', 'posts', 'comments', 'settings', 'billing', 'analytics',
          'reports', 'exports', 'integrations', 'webhooks', 'api'
        ]);
        const action = faker.helpers.arrayElement([
          'read', 'write', 'update', 'delete', 'create', 'list', 'manage'
        ]);
        return `${resource}:${action}:${idx}`;
      });

      // Generate audit trail with long strings
      user.auditTrail = Array.from({ length: 20 + Math.floor(rng() * 30) }, () => {
        const action = faker.helpers.arrayElement([
          'login', 'logout', 'password_change', 'profile_update', 'settings_change',
          'permission_grant', 'permission_revoke', 'data_export', 'data_delete'
        ]);
        const timestamp = faker.date.recent({ days: 90 }).toISOString();
        const ip = faker.internet.ip();
        const userAgent = faker.internet.userAgent();
        const details = faker.lorem.sentence(20);
        return `[${timestamp}] ${action} from ${ip} - ${userAgent} - ${details}`;
      });

      // Generate base64 blobs to inflate size (simulate file attachments or similar)
      user.blobs = [
        Buffer.from(faker.lorem.paragraphs(50)).toString('base64'),
        Buffer.from(faker.lorem.paragraphs(50)).toString('base64'),
      ];
    }

    users.push(user);
  }

  return users;
}

/**
 * Simple hash function to convert string seed to number for faker
 */
function hashSeed(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}
