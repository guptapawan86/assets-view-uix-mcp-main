/**
 * AioExecutor - Execute Adobe I/O CLI commands
 * Adapted from app-builder-mcp-server patterns (no dependency).
 */

import { spawn } from 'child_process';

export interface AioCommandResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  command: string;
}

export interface ExecuteOptions {
  stdin?: string;
  timeout?: number;
  cwd?: string;
}

export class AioExecutor {
  private static readonly AIO_COMMAND = process.platform === 'win32' ? 'aio.cmd' : 'aio';
  private static readonly TIMEOUT_MS = 300000; // 5 minutes

  /**
   * Execute an AIO CLI command
   */
  static async executeCommand(args: string[], options?: ExecuteOptions): Promise<AioCommandResult> {
    const command = `${this.AIO_COMMAND} ${args.join(' ')}`;
    const timeout = options?.timeout || this.TIMEOUT_MS;
    const workingDirectory = options?.cwd || process.cwd();

    const envVars = {
      ...process.env,
      CI: 'true',
      TERM: 'dumb',
      NO_COLOR: '1',
      DEBIAN_FRONTEND: 'noninteractive',
      AIO_CLI_NO_TTY: 'true',
    };

    return new Promise((resolve) => {
      const child = spawn(this.AIO_COMMAND, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: envVars,
        shell: process.platform === 'win32',
        cwd: workingDirectory,
        detached: false,
      });

      let stdout = '';
      let stderr = '';

      const timeoutId = setTimeout(() => {
        child.kill();
        resolve({
          success: false,
          stdout,
          stderr: `Command timed out after ${timeout / 1000} seconds`,
          exitCode: -1,
          command,
        });
      }, timeout);

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        clearTimeout(timeoutId);
        resolve({
          success: code === 0,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code ?? 0,
          command,
        });
      });

      child.on('error', (error) => {
        clearTimeout(timeoutId);
        resolve({
          success: false,
          stdout: '',
          stderr: error.message,
          exitCode: -1,
          command,
        });
      });
    });
  }

  /**
   * Check if AIO CLI is installed
   */
  static async checkAioInstalled(): Promise<boolean> {
    try {
      const result = await this.executeCommand(['--version'], { timeout: 10000 });
      return result.success;
    } catch {
      return false;
    }
  }

  /**
   * Format error messages for user-friendly output
   */
  static formatError(result: AioCommandResult): string {
    const combined = result.stderr || result.stdout || '';
    if (combined.includes('not found') || combined.includes('command not found')) {
      return 'Adobe I/O CLI (aio) is not installed. Please install it first: npm install -g @adobe/aio-cli';
    }
    if (combined.includes('not logged in') || combined.includes('authentication')) {
      return 'You are not logged in to Adobe I/O. Run `aio login` to authenticate.';
    }
    if (combined.includes('workspace')) {
      return 'Workspace issue detected. Check workspace configuration or run `aio app use` to import Developer Console config.';
    }
    if (combined.includes('permission')) {
      return 'Permission denied. Check your access rights or try logging in again.';
    }
    if (combined.includes('network') || combined.includes('timeout')) {
      return 'Network issue detected. Check your internet connection and try again.';
    }
    return result.stderr || result.stdout || 'An unexpected error occurred';
  }
}
