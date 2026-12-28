export const DEVELOPER_EMAIL = 'brucericch91@gmail.com';
export const DEVELOPER_MAILTO =
  'mailto:brucericch91@gmail.com?subject=BRUCE%20RETAIL%20LTD%20Dashboard%20Inquiry';
export const DEVELOPER_LINKEDIN =
  'https://rw.linkedin.com/in/nsengiyumva-bruce-abab3a386';

interface FooterProps {
  onOpenAbout: () => void;
  onOpenContact: () => void;
}

export function Footer({ onOpenAbout, onOpenContact }: FooterProps) {
  return (
    <footer className="no-print border-t border-slate-200 bg-white px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="font-semibold text-slate-800">
            BRUCE RETAIL LTD – Business Operations Dashboard
          </p>
          <p>
            Created by Nsengiyumva Bruce · © 2026 Nsengiyumva Bruce. All rights reserved.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={onOpenAbout}
            className="transition-colors hover:text-slate-900 hover:underline underline-offset-2 whitespace-nowrap"
          >
            About This Project
          </button>
          <button
            type="button"
            onClick={onOpenContact}
            className="transition-colors hover:text-slate-900 hover:underline underline-offset-2 whitespace-nowrap"
          >
            Contact the Developer
          </button>
          <a
            href={DEVELOPER_LINKEDIN}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-blue-700 hover:underline underline-offset-2 whitespace-nowrap"
          >
            LinkedIn
          </a>
          <a
            href={DEVELOPER_MAILTO}
            className="transition-colors hover:text-blue-700 hover:underline underline-offset-2 whitespace-nowrap"
          >
            Email
          </a>
        </nav>
      </div>
    </footer>
  );
}
