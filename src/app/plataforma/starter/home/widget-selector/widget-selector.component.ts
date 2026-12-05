import { TranslateModule } from '@ngx-translate/core';
import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IWidgetRegistryDef, WIDGET_MAP } from 'src/app/plataforma/starter/home/widget-registry';

@Component({
  selector: 'app-widget-selector',
  imports: [TranslateModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './widget-selector.component.html'
})
export class WidgetSelectorComponent implements OnInit {
  @Input() type: string = '';
  @Input() data: any = null;
  /** Tablero del sistema (2026-12-03): widgets de una aplicación que usa esta pantalla. La app pasa su propio registro; el núcleo no la
   *  importa (regla 26). Si el código no está ahí, se busca en el registro de la Plataforma. */
  @Input() registro: { [key: string]: IWidgetRegistryDef } | null = null;

  public componenteVisual: any = null;

  ngOnInit() {
    const registro = this.registro?.[this.type] || WIDGET_MAP[this.type];

    if (registro && registro.componente) {
      this.componenteVisual = registro.componente;
    } else {
      console.error(`❌ ERROR CRÍTICO: El widget "${this.type}" NO está registrado en WIDGET_MAP.`);
      this.componenteVisual = null;
    }
  }
}
