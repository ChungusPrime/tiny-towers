import { Scene, GameObjects } from 'phaser';

export class MainMenu extends Scene {
    background: GameObjects.Image;
    logo: GameObjects.Image;
    title: GameObjects.Text;

    constructor () {
        super('MainMenu');
    }

    create () {
        this.title = this.add.text(this.scale.width / 2, 25, 'Tiny Towers', {
            fontFamily: 'Arial Black', fontSize: 36, color: '#ffffff',
            stroke: '#000000', strokeThickness: 8,
            align: 'center'
        }).setOrigin(0.5);

        for (let i = 1; i < 11; i++) {
            this.add.text(this.scale.width / 2, 100 + (i * 50), `Map ${i}`, {
                fontFamily: 'Arial Black', fontSize: 24, color: '#ffffff',
                stroke: '#000000', strokeThickness: 4,
                align: 'center'
            }).setOrigin(0.5).setInteractive({ cursor: 'pointer' }).on('pointerdown', () => {
                this.scene.start('Game', { mapKey: `map${i}` });
            });
        }
    }
}
