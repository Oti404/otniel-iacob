import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Project } from '@monorepo/shared';
import { ContentService } from '../../../../core/services/content.service';
import { IconComponent } from '../../../../shared/ui/icon.component';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-11" → "Nov 2025" */
function formatMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${MONTHS[Number(m) - 1] ?? ''} ${y}`.trim();
}

/**
 * Projects come from the otnielcodes.com catalog (served by GET /api/projects),
 * already filtered and ordered there.
 */
@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './projects.html',
  styleUrl: './projects.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Projects {
  private content = inject(ContentService);

  readonly projects = toSignal(this.content.getProjects(), { initialValue: [] as Project[] });
  readonly expanded = signal<ReadonlySet<string>>(new Set());

  isExpanded(name: string): boolean {
    return this.expanded().has(name);
  }

  toggle(name: string): void {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  /** "Nov 2025 – Oct 2026", "Oct 2026 – present", "Nov 2026", or null without dates. */
  period(p: Project): string | null {
    if (!p.startDate) return p.endDate ? formatMonth(p.endDate) : null;
    if (!p.endDate) return `${formatMonth(p.startDate)} – present`;
    if (p.endDate === p.startDate) return formatMonth(p.startDate);
    return `${formatMonth(p.startDate)} – ${formatMonth(p.endDate)}`;
  }
}
