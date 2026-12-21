import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { createUser, hasUsers } from './db.js';

function setInputEcho(enabled) {
  execFileSync('stty', [enabled ? 'echo' : '-echo'], { stdio:['inherit', 'ignore', 'inherit'] });
}

function askHiddenPasswords() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Run this command in a terminal so the password can be entered without echo.');
  }

  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder('utf8');
    let password = '';
    let answer = '';
    let confirming = false;
    let ignoreLineFeed = false;
    let rawModeEnabled = false;
    const cleanup = () => {
      process.stdin.removeListener('data', onData);
      process.removeListener('SIGINT', interrupt);
      process.removeListener('SIGTERM', terminate);
      process.removeListener('SIGHUP', terminate);
      if (rawModeEnabled) process.stdin.setRawMode(false);
      process.stdin.pause();
      setInputEcho(true);
    };
    const cancel = error => {
      cleanup();
      reject(error);
    };
    const finish = () => {
      cleanup();
      resolve({ password, confirm:answer });
    };
    const submitLine = () => {
      process.stdout.write('\n');
      if (!confirming) {
        password = answer;
        answer = '';
        confirming = true;
        process.stdout.write('Confirm password: ');
      } else {
        finish();
      }
    };
    const onData = chunk => {
      for (const char of decoder.write(chunk)) {
        if (ignoreLineFeed) {
          ignoreLineFeed = false;
          if (char === '\n') continue;
        }
        if (char === '\r' || char === '\n') {
          ignoreLineFeed = char === '\r';
          submitLine();
        } else if (char === '\u0003' || char === '\u0004') {
          cancel(new Error('Cancelled.'));
          return;
        } else if (char === '\u007f' || char === '\b') {
          const characters = Array.from(answer);
          if (characters.length) {
            characters.pop();
            answer = characters.join('');
            process.stdout.write('\b \b');
          }
        } else if (char >= ' ') {
          answer += char;
          process.stdout.write('*');
        }
      }
    };
    const interrupt = () => {
      cleanup();
      process.exit(130);
    };
    const terminate = () => {
      cleanup();
      process.exit(143);
    };

    try {
      setInputEcho(false);
      process.stdin.setRawMode(true);
      rawModeEnabled = true;
      process.stdin.on('data', onData);
      process.once('SIGINT', interrupt);
      process.once('SIGTERM', terminate);
      process.once('SIGHUP', terminate);
      process.stdin.resume();
      process.stdout.write('New password (minimum 14 characters): ');
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

const [emailArg, nameArg, roleArg = 'admin'] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();
const name = (nameArg || '').trim();
const role = roleArg.trim().toLowerCase();

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || !['admin', 'dentist', 'reception'].includes(role)) {
  console.error('Usage: npm run create-user -- email@example.com "Staff name" [admin|dentist|reception]');
  process.exit(1);
}
if (!hasUsers() && role !== 'admin') {
  console.error('The first staff account must be an administrator.');
  process.exit(1);
}
if (role === 'admin' && hasUsers()) {
  console.error('An active staff account already exists. Use an existing admin account or create a non-admin account.');
  process.exit(1);
}

const { password, confirm } = await askHiddenPasswords();
if (password !== confirm) {
  console.error('Passwords do not match.');
  process.exit(1);
}
if (password.length < 14 || password.length > 256) {
  console.error('Password must be between 14 and 256 characters.');
  process.exit(1);
}

try {
  const user = createUser({ email, name, role, password });
  console.log(`Created ${user.role} account for ${user.email}.`);
} catch (error) {
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    console.error('A staff account with that email already exists.');
    process.exitCode = 1;
  } else {
    throw error;
  }
} finally {
  setInputEcho(true);
}
