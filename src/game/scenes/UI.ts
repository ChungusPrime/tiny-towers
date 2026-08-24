import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { Game } from './Game';
import { TowerMapping } from '../utils';

class BuyTowerButton extends Phaser.GameObjects.Sprite {
    private gameScene: Game;
    private label: Phaser.GameObjects.Text;
    constructor(scene: Phaser.Scene, gameScene: Game, x: number, y: number, type: string) {
        super(scene, x, y, "tilesheet", TowerMapping[type].sprite);
        this.gameScene = gameScene;
        this.setInteractive({ cursor: 'pointer' });
        this.setScale(0.5);
        this.setOrigin(0, 0);
        this.on('pointerdown', () => {
            if (this.gameScene.Cash >= TowerMapping[type].cost) {
                this.scene.input.stopPropagation();
                this.gameScene.activateBuyMode(type);
            } else {
                console.log(`Not enough cash to purchase ${type}.`);
            }
        });
        this.scene.add.existing(this);
        this.label = this.scene.add.text(this.getRightCenter().x + 4, this.getRightCenter().y, `${type} ($${TowerMapping[type].cost})`, { fontFamily: 'Arial Black', fontSize: 14, color: '#ffffff' }).setOrigin(0, 0.5);
        this.scene.add.existing(this.label);
    }
}

export class UI extends Scene {

    public livesText: Phaser.GameObjects.Text;
    public cashText: Phaser.GameObjects.Text;
    public livesSprite: Phaser.GameObjects.Sprite;
    public cashSprite: Phaser.GameObjects.Sprite;
    public Game: Game;

    constructor () {
        super('UI');
    }

    gameOver() {
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x000000, 0.65).setOrigin(0, 0);
        this.add.text(this.cameras.main.centerX, this.cameras.main.centerY - 50, 'Game Over', { fontFamily: 'Arial Black', fontSize: 48, color: '#ff0000' }).setOrigin(0.5);
        const restartText = this.add.text(this.cameras.main.centerX, this.cameras.main.centerY + 90, 'Restart', { fontFamily: 'Arial Black', fontSize: 48, color: '#ff0000' }).setOrigin(0.5);
        restartText.setInteractive({ cursor: 'pointer' });
        restartText.on('pointerdown', () => {
            this.scene.stop('UI');
            this.Game.scene.restart({ mapKey: this.Game.mapKey });
        });
        const menuText = this.add.text(this.cameras.main.centerX, this.cameras.main.centerY + 150, 'Back To Menu', { fontFamily: 'Arial Black', fontSize: 48, color: '#ff0000' }).setOrigin(0.5);
        menuText.setInteractive({ cursor: 'pointer' });
        menuText.on('pointerdown', () => {
            this.scene.stop('Game');
            this.scene.stop('UI');
            this.scene.start('MainMenu');
        });
    }

    create () {
        this.Game = this.scene.get('Game') as Game;
        this.livesSprite = this.add.sprite(10, 10, "tilesheet", 289).setOrigin(0, 0).setScale(0.5);
        this.livesText = this.add.text(this.livesSprite.getRightCenter().x + 4, this.livesSprite.getRightCenter().y, '3', { fontFamily: 'Arial Black', fontSize: 16, color: '#ffffff' }).setOrigin(0, 0.5);
        this.cashSprite = this.add.sprite(10, 40, "tilesheet", 287).setOrigin(0, 0).setScale(0.5);
        this.cashText = this.add.text(this.cashSprite.getRightCenter().x + 4, this.cashSprite.getRightCenter().y, '100', { fontFamily: 'Arial Black', fontSize: 16, color: '#ffffff' }).setOrigin(0, 0.5);
        this.events.on('updateLives', (lives: number) => { this.livesText.setText(`${lives}`); });
        this.events.on('updateCash', (cash: number) => { this.cashText.setText(`${cash}`); });
        new BuyTowerButton(this, this.Game, 10, 80, "MG Tower");
        new BuyTowerButton(this, this.Game, 10, 120, "Sniper Tower");
        new BuyTowerButton(this, this.Game, 10, 160, "Rocket Tower");
        new BuyTowerButton(this, this.Game, 10, 200, "Cannon Tower");
        new BuyTowerButton(this, this.Game, 10, 240, "Flak Tower");
    }

}