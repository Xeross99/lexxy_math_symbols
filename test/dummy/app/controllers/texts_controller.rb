class TextsController < ApplicationController
  def edit
    @text = Text.find(params[:id])
  end

  def update
    @text = Text.find(params[:id])
    @text.update!(params.require(:text).permit(:body))
    redirect_to edit_text_path(@text), notice: "Zapisano."
  end
end
