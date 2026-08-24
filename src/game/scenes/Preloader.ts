import { Scene } from 'phaser';

import tilesheet from '../assets/towerDefense_tilesheet.png';
import map1 from '../assets/map1.json';

export class Preloader extends Scene {
    constructor () {
        super('Preloader');
    }

    init () {
        this.add.rectangle(512, 384, 468, 32).setStrokeStyle(1, 0xffffff);
        const bar = this.add.rectangle(512-230, 384, 4, 28, 0xffffff);
        this.load.on('progress', (progress: number) => {
            bar.width = 4 + (460 * progress);
        });
    }

    preload () {
        this.load.spritesheet('tilesheet', tilesheet, { frameWidth: 64, frameHeight: 64 });
        this.load.tilemapTiledJSON('map1', map1);
    }

    create () {
        this.scene.start('MainMenu');
    }
}
