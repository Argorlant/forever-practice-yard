import type { Combat } from '../engine/combat';
import type { SummitFight } from './hyjal';
import { AncientFight, BandalarFight, GharalisFight, GloomlurkerFight, KathrisFight } from './hyjal-east';
import { AnaraFight, BattalionFight, MinderelFight, SylvestrisFight } from './hyjal-peaks';
import type { SummitId } from './hyjal-jobs';
import { CouncilFight, NythusFight, StillwindFight, WildKingFight } from './hyjal-summit';
import type { Role } from './prison';

const fights: Record<SummitId, new (c: Combat, role: Role) => SummitFight> = {
  bandalar: BandalarFight, gloomlurker: GloomlurkerFight, gharalis: GharalisFight, kathris: KathrisFight, ancient: AncientFight,
  battalion: BattalionFight, sylvestris: SylvestrisFight, anara: AnaraFight, minderel: MinderelFight,
  stillwind: StillwindFight, council: CouncilFight, nythus: NythusFight, wildking: WildKingFight,
};
export function summitFight(id: SummitId, c: Combat, role: Role): SummitFight { return new fights[id](c, role); }
