import type { ReactNode } from 'react';
import { ContourModel, FourierStackModel, LandscapeModel, OrthogonalityModel, RiemannSphereModel } from './modelsComplex';
import { BodyVolumeModel, CurtainModel, GreenModel, PolarCellsModel, PotentialModel, RiemannVolumeModel, WorkModel } from './modelsIntegrals';

export interface ModelDef {
  id: string;
  title: string;
  /** Что показывает модель — подпись на кнопке запуска. */
  about: string;
  tickets: number[];
  render: () => ReactNode;
}

export const MODELS: ModelDef[] = [
  { id: 'riemann', title: 'Двойной интеграл как объём', about: 'интегральные суммы — столбики под поверхностью', tickets: [1, 3], render: () => <RiemannVolumeModel /> },
  { id: 'polar', title: 'Полярное разбиение', about: 'почему в полярных координатах появляется r', tickets: [2], render: () => <PolarCellsModel /> },
  { id: 'body', title: 'Тело между поверхностями', about: 'параболоид, плоскость, проекция и цилиндрические трубки', tickets: [2, 3], render: () => <BodyVolumeModel /> },
  { id: 'curtain', title: 'КРИ-1 — занавеска над кривой', about: 'площадь занавески = ∫ f dl, масса проволоки', tickets: [4], render: () => <CurtainModel /> },
  { id: 'work', title: 'КРИ-2 — работа силы', about: 'поле, путь, забор из проекций силы', tickets: [5], render: () => <WorkModel /> },
  { id: 'green', title: 'Формула Грина', about: 'вертушки-вихри внутри и циркуляция по границе', tickets: [6], render: () => <GreenModel /> },
  { id: 'potential', title: 'Потенциал и односвязность', about: 'интеграл — подъём по поверхности; винтовая лестница вихря', tickets: [7], render: () => <PotentialModel /> },
  { id: 'sphere', title: 'Сфера Римана', about: 'стереографическая проекция, окрестность ∞', tickets: [8, 9, 10], render: () => <RiemannSphereModel /> },
  { id: 'landscape', title: 'Рельеф |f(z)| и цвет arg f', about: 'нули — ямки, полюсы — башни, существенная особенность', tickets: [10, 16, 18, 19, 22], render: () => <LandscapeModel /> },
  { id: 'harmonic', title: 'Re f и Im f — гармонические поверхности', about: 'сёдла без максимумов внутри', tickets: [11, 12], render: () => <LandscapeModel initial="z2" initialMode="re" /> },
  { id: 'contour', title: 'Контур и вычеты', about: 'двигайте контур через полюсы — интеграл скачет на 2πi·res', tickets: [13, 14, 15, 20, 21, 23], render: () => <ContourModel /> },
  { id: 'laurent', title: 'Кольца ряда Лорана', about: 'особые точки делят плоскость на кольца', tickets: [17, 19], render: () => <ContourModel initialShape="rings" /> },
  { id: 'halfplane', title: 'Полукруг для несобственного интеграла', about: 'отрезок + дуга, полюсы верхней полуплоскости', tickets: [24], render: () => <ContourModel initialShape="half" /> },
  { id: 'ortho', title: 'Ортогональность cos nx, sin mx', about: 'площади под произведением гасятся', tickets: [25, 26], render: () => <OrthogonalityModel /> },
  { id: 'fourier', title: 'Ряд Фурье — сумма гармоник', about: 'гармоники в глубину, Гиббс, Парсеваль', tickets: [27, 28, 29, 30, 31, 32, 33, 34, 35], render: () => <FourierStackModel /> },
];

export function modelsOfTicket(n: number): ModelDef[] {
  return MODELS.filter((m) => m.tickets.includes(n));
}
