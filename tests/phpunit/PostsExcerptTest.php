<?php
/**
 * Posts excerpt: custom excerpt, trim, and tag stripping.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class PostsExcerptTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		Functions\when( 'has_stackable_v2_frontend_compatibility' )->justReturn( false );
		Functions\when( 'has_stackable_v2_editor_compatibility' )->justReturn( false );
		$this->require_plugin_file( 'src/block/posts/index.php' );
		$this->require_plugin_file( 'src/deprecated/v2/block/blog-posts/index.php' );
	}

	public function test_custom_excerpt_is_used_when_present() {
		Functions\when( 'get_post_field' )->alias( function( $field ) {
			return 'post_excerpt' === $field ? 'Custom excerpt here' : '';
		} );

		$excerpt = Stackable_Posts_Block::get_excerpt_by_post_id( 1, array(), 55 );
		$this->assertSame( 'Custom excerpt here', $excerpt );
	}

	public function test_content_is_trimmed_when_no_excerpt() {
		Functions\when( 'get_post_field' )->justReturn( '' );
		$words = implode( ' ', array_fill( 0, 20, 'word' ) );
		$excerpt = Stackable_Posts_Block::get_excerpt_by_post_id( 1, array(
			'post_content' => $words,
		), 5 );
		$this->assertLessThan( strlen( $words ), strlen( $excerpt ) );
		$this->assertStringStartsWith( 'word word word word word', $excerpt );
	}

	public function test_anchor_tags_are_not_left_in_excerpt() {
		Functions\when( 'get_post_field' )->justReturn( '' );
		$excerpt = Stackable_Posts_Block::get_excerpt_by_post_id( 1, array(
			'post_content' => '<a href="https://evil.example">click</a> more words here please',
		), 10 );
		$this->assertStringNotContainsString( '<a', $excerpt );
	}

	public function protected_post_cases() {
		return array(
			'custom excerpt' => array( 'Hidden excerpt' ),
			'content only' => array( '' ),
		);
	}

	/**
	 * @dataProvider protected_post_cases
	 */
	public function test_excerpt_is_empty_while_post_password_is_required( $custom_excerpt ) {
		Functions\when( 'post_password_required' )->alias( function( $post_id ) {
			return 1 === $post_id;
		} );
		Functions\when( 'get_post_field' )->alias( function( $field ) use ( $custom_excerpt ) {
			return 'post_excerpt' === $field ? $custom_excerpt : 'Hidden content';
		} );

		$this->assertSame( '', Stackable_Posts_Block::get_excerpt_by_post_id( 1, array(
			'post_content' => 'Hidden content',
		), 55 ) );
	}

	/**
	 * @dataProvider protected_post_cases
	 */
	public function test_v2_excerpt_is_empty_while_post_password_is_required( $custom_excerpt ) {
		Functions\when( 'post_password_required' )->alias( function( $post_id ) {
			return 1 === $post_id;
		} );
		Functions\when( 'get_post_field' )->alias( function( $field ) use ( $custom_excerpt ) {
			return 'post_excerpt' === $field ? $custom_excerpt : 'Hidden content';
		} );

		$this->assertSame( '', stackable_get_excerpt_v2( 1, array(
			'post_content' => 'Hidden content',
		) ) );
		// The v2 REST field is public, so it needs the same protection.
		$this->assertSame( '', stackable_post_excerpt_v2( array( 'id' => 1 ) ) );
		$this->assertNotSame( '', stackable_post_excerpt_v2( array( 'id' => 2 ) ) );
	}

	public function test_cjk_without_spaces_is_one_word_today() {
		Functions\when( 'get_post_field' )->justReturn( '' );
		$chinese = '这是一段没有空格的中文内容用于测试摘要长度';
		$excerpt = Stackable_Posts_Block::get_excerpt_by_post_id( 1, array(
			'post_content' => $chinese,
		), 5 );
		$this->assertSame( $chinese, $excerpt );
	}
}
